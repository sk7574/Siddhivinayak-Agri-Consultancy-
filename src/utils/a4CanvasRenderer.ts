import {
  A4_HEIGHT,
  A4_MARGIN_BOTTOM,
  A4_MARGIN_X,
  A4_WIDTH,
  computeA4LayoutPlan,
  type A4LayoutPlan,
  type FontWeight,
  type RenderedProductRow,
} from './a4LayoutEngine';
import type {ScheduleDraft} from './scheduleLogic';
import {
  DEFAULT_HEADER_TOP_PERCENT,
  DEFAULT_SCHEDULE_FONT_PERCENT,
  type TemplateRecord,
} from './templateLogic';

const FONT_STACK = `'Plus Jakarta Sans', 'Noto Sans Devanagari', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load template image for A4 preview.'));
    img.src = src;
  });
}

function drawProductRow(
  ctx: CanvasRenderingContext2D,
  row: RenderedProductRow,
  colX: number,
  colWidth: number,
  rowFontSize: number,
  rowLineHeight: number,
  doseColor: string,
  isLast: boolean
): void {
  const firstLineY = row.y + rowFontSize;

  ctx.textBaseline = 'alphabetic';
  ctx.font = `600 ${rowFontSize}px ${FONT_STACK}`;
  ctx.fillStyle = '#140F0C';
  ctx.textAlign = 'left';
  row.nameLines.forEach((line, idx) => {
    ctx.fillText(line, colX, firstLineY + idx * rowLineHeight);
  });

  ctx.font = `700 ${rowFontSize}px ${FONT_STACK}`;
  ctx.fillStyle = doseColor;
  ctx.textAlign = 'right';
  ctx.fillText(row.doseText, colX + colWidth, firstLineY);
  ctx.textAlign = 'left';

  if (!isLast) {
    const sepY = row.y + row.height - Math.max(4, Math.round(rowFontSize * 0.24));
    ctx.strokeStyle = 'rgba(43, 33, 24, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(colX, sepY);
    ctx.lineTo(colX + colWidth, sepY);
    ctx.stroke();
  }
}

export async function renderScheduleToA4Canvas(
  canvas: HTMLCanvasElement,
  draft: ScheduleDraft,
  template: TemplateRecord | null,
  headerTopPercentOverride?: number,
  fontPercentOverride?: number
): Promise<A4LayoutPlan> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await Promise.race([
        Promise.all([
          document.fonts.ready,
          document.fonts.load('700 54px "Noto Sans Devanagari"', 'रमेश'),
          document.fonts.load('600 31px "Noto Sans Devanagari"', 'रमेश'),
        ]),
        new Promise<void>((resolve) => setTimeout(resolve, 400)),
      ]);
    } catch {
      // Proceed cleanly offline if web font promise rejects
    }
  }

  canvas.width = A4_WIDTH;
  canvas.height = A4_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not available.');
  }

  // White A4 background base
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, A4_WIDTH, A4_HEIGHT);

  // Draw uploaded A4 letterhead template untouched
  if (template?.dataUrl) {
    const img = await loadImage(template.dataUrl);
    const scale = Math.min(A4_WIDTH / img.naturalWidth, A4_HEIGHT / img.naturalHeight);
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    const drawX = (A4_WIDTH - drawW) / 2;
    ctx.drawImage(img, drawX, 0, drawW, drawH);
  } else {
    ctx.strokeStyle = '#E8D5A3';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, A4_WIDTH - 36, A4_HEIGHT - 36);
  }

  const measureText = (text: string, fontSize: number, weight: FontWeight): number => {
    ctx.font = `${weight} ${fontSize}px ${FONT_STACK}`;
    return ctx.measureText(text).width;
  };

  const effectiveTopPercent =
    headerTopPercentOverride ?? template?.headerTopPercent ?? DEFAULT_HEADER_TOP_PERCENT;
  const effectiveFontPercent = fontPercentOverride ?? DEFAULT_SCHEDULE_FONT_PERCENT;

  const plan = computeA4LayoutPlan(
    draft,
    effectiveTopPercent,
    measureText,
    effectiveFontPercent
  );

  // Clip strictly inside A4 safe writing bounds below top letterhead area
  ctx.save();
  ctx.beginPath();
  ctx.rect(
    A4_MARGIN_X - 8,
    plan.startY - 6,
    A4_WIDTH - (A4_MARGIN_X - 8) * 2,
    A4_HEIGHT - A4_MARGIN_BOTTOM - plan.startY + 14
  );
  ctx.clip();

  // Bold Farmer Name Header above columns and below template top area
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = `700 ${plan.farmerFontSize}px ${FONT_STACK}`;
  ctx.fillStyle = '#5C0A1E';
  plan.farmerLines.forEach((line, idx) => {
    ctx.fillText(line, A4_MARGIN_X, plan.farmerY + idx * plan.farmerLineHeight);
  });

  ctx.strokeStyle = '#C9A227';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(A4_MARGIN_X, plan.farmerDividerY);
  ctx.lineTo(A4_WIDTH - A4_MARGIN_X, plan.farmerDividerY);
  ctx.stroke();

  // Ordered category columns side by side (1 full width, 2 equal columns, or 3 equal columns: Spray | Basal Dose | Drip)
  if (plan.orderedSections.length > 0) {
    // Shared horizontal rule below column headings
    ctx.strokeStyle = 'rgba(92, 10, 30, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(A4_MARGIN_X, plan.columnHeaderLineY);
    ctx.lineTo(A4_WIDTH - A4_MARGIN_X, plan.columnHeaderLineY);
    ctx.stroke();

    // Thin gold vertical divider lines between columns
    if (plan.dividersX.length > 0) {
      const dividerBottomY = Math.min(
        plan.maxBottomY,
        Math.max(plan.columnHeaderLineY + 90, plan.usedBottomY + 12)
      );
      ctx.strokeStyle = 'rgba(201, 162, 39, 0.65)';
      ctx.lineWidth = 3;
      for (const divX of plan.dividersX) {
        ctx.beginPath();
        ctx.moveTo(divX, plan.columnsTopY);
        ctx.lineTo(divX, dividerBottomY);
        ctx.stroke();
      }
    }

    for (const sec of plan.orderedSections) {
      const accentColor = sec.category === 'spray' ? '#5C0A1E' : '#0B3D2E';

      // Clip text strictly inside each column so long names/doses never cross vertical dividers
      ctx.save();
      ctx.beginPath();
      ctx.rect(
        sec.x - 4,
        plan.columnsTopY - 6,
        sec.width + 8,
        A4_HEIGHT - A4_MARGIN_BOTTOM - plan.columnsTopY + 14
      );
      ctx.clip();

      ctx.font = `700 ${plan.columnHeaderFontSize}px ${FONT_STACK}`;
      ctx.fillStyle = accentColor;
      ctx.textAlign = 'left';
      sec.headerLines.forEach((line, idx) => {
        ctx.fillText(line, sec.x, sec.headerY + idx * plan.columnHeaderLineHeight);
      });

      for (const dateSection of sec.sections) {
        ctx.font = `700 ${plan.dateFontSize}px ${FONT_STACK}`;
        ctx.fillStyle = accentColor;
        ctx.textAlign = 'left';
        dateSection.dateLines.forEach((line, idx) => {
          ctx.fillText(
            line,
            sec.x,
            dateSection.y + plan.dateFontSize + idx * plan.dateLineHeight
          );
        });

        dateSection.rows.forEach((row, idx) => {
          drawProductRow(
            ctx,
            row,
            sec.x,
            sec.width,
            plan.rowFontSize,
            plan.rowLineHeight,
            accentColor,
            idx === dateSection.rows.length - 1
          );
        });
      }

      ctx.restore();
    }

    ctx.restore();
    return plan;
  }

  // Column Headings (legacy multi-column layout)
  ctx.font = `700 ${plan.columnHeaderFontSize}px ${FONT_STACK}`;
  ctx.fillStyle = '#5C0A1E';
  plan.sprayColumn.headerLines.forEach((line, idx) => {
    ctx.fillText(
      line,
      plan.sprayColumn.x,
      plan.sprayColumn.headerY + idx * plan.columnHeaderLineHeight
    );
  });

  if (plan.basalColumn) {
    ctx.fillStyle = '#0B3D2E';
    plan.basalColumn.headerLines.forEach((line, idx) => {
      ctx.fillText(
        line,
        plan.basalColumn!.x,
        plan.basalColumn!.headerY + idx * plan.columnHeaderLineHeight
      );
    });
  }

  ctx.fillStyle = '#0B3D2E';
  plan.dripColumn.headerLines.forEach((line, idx) => {
    ctx.fillText(
      line,
      plan.dripColumn.x,
      plan.dripColumn.headerY + idx * plan.columnHeaderLineHeight
    );
  });

  // Horizontal rule below column headers
  ctx.strokeStyle = 'rgba(92, 10, 30, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(A4_MARGIN_X, plan.columnHeaderLineY);
  ctx.lineTo(A4_WIDTH - A4_MARGIN_X, plan.columnHeaderLineY);
  ctx.stroke();

  // Vertical dividers between columns
  const dividerBottomY = Math.min(
    plan.maxBottomY,
    Math.max(plan.columnHeaderLineY + 90, plan.usedBottomY + 12)
  );
  ctx.strokeStyle = 'rgba(201, 162, 39, 0.55)';
  ctx.lineWidth = 3;
  for (const divX of plan.dividersX) {
    ctx.beginPath();
    ctx.moveTo(divX, plan.columnsTopY);
    ctx.lineTo(divX, dividerBottomY);
    ctx.stroke();
  }

  // Left Column: Spray Dates + Products
  for (const section of plan.sprayColumn.sections) {
    ctx.font = `700 ${plan.dateFontSize}px ${FONT_STACK}`;
    ctx.fillStyle = '#5C0A1E';
    ctx.textAlign = 'left';
    section.dateLines.forEach((line, idx) => {
      ctx.fillText(
        line,
        plan.sprayColumn.x,
        section.y + plan.dateFontSize + idx * plan.dateLineHeight
      );
    });

    section.rows.forEach((row, idx) => {
      drawProductRow(
        ctx,
        row,
        plan.sprayColumn.x,
        plan.sprayColumn.width,
        plan.rowFontSize,
        plan.rowLineHeight,
        '#5C0A1E',
        idx === section.rows.length - 1
      );
    });
  }

  // Middle Column: Basal Dose (when selected)
  if (plan.basalColumn) {
    plan.basalColumn.rows.forEach((row, idx) => {
      drawProductRow(
        ctx,
        row,
        plan.basalColumn!.x,
        plan.basalColumn!.width,
        plan.rowFontSize,
        plan.rowLineHeight,
        '#0B3D2E',
        idx === plan.basalColumn!.rows.length - 1
      );
    });
  }

  // Right Column: Drip Dates + Products
  for (const section of plan.dripColumn.sections) {
    ctx.font = `700 ${plan.dateFontSize}px ${FONT_STACK}`;
    ctx.fillStyle = '#0B3D2E';
    ctx.textAlign = 'left';
    section.dateLines.forEach((line, idx) => {
      ctx.fillText(
        line,
        plan.dripColumn.x,
        section.y + plan.dateFontSize + idx * plan.dateLineHeight
      );
    });

    section.rows.forEach((row, idx) => {
      drawProductRow(
        ctx,
        row,
        plan.dripColumn.x,
        plan.dripColumn.width,
        plan.rowFontSize,
        plan.rowLineHeight,
        '#0B3D2E',
        idx === section.rows.length - 1
      );
    });
  }

  ctx.restore();
  return plan;
}
