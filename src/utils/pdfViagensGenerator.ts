import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export type TipoRelatorioViagens =
  | 'historico_viagens'
  | 'conferencia_pagador'
  | 'operacional_viagens'
  | 'produtividade_frota';

export interface PayloadGeracaoPdfViagens {
  tipo: TipoRelatorioViagens;
  titulo: string;
  subtitulo?: string;
  orientacao: 'portrait' | 'landscape';
  nomeArquivo: string;
  filtrosResumo: string[];
  colunas: string[];
  linhas: (string | number)[][];
  rodapeTotais?: (string | number)[];
  blocosResumo?: { label: string; valor: string }[];
}

export function gerarDocumentoPdfViagens(payload: PayloadGeracaoPdfViagens): {
  doc: jsPDF;
  nomeArquivo: string;
} {
  const doc = new jsPDF({
    orientation: payload.orientacao,
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 12;

  // Cabeçalho Institucional - Bacchiega Transporte
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(marginX, 10, pageWidth - marginX * 2, 16, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('BACCHIEGA TRANSPORTE', marginX + 4, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(payload.titulo.toUpperCase(), marginX + 4, 22.5);

  doc.setFontSize(8);
  const dataEmissao = `Emitido em: ${new Date().toLocaleString('pt-BR')}`;
  doc.text(dataEmissao, pageWidth - marginX - 4, 17, { align: 'right' });

  if (payload.subtitulo) {
    doc.text(payload.subtitulo, pageWidth - marginX - 4, 22.5, {
      align: 'right',
    });
  }

  let cursorY = 31;

  // Barra de Filtros Aplicados
  if (payload.filtrosResumo.length > 0) {
    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const textoFiltros = `Filtros: ${payload.filtrosResumo.join('  •  ')}`;
    const linhasFiltro = doc.splitTextToSize(
      textoFiltros,
      pageWidth - marginX * 2
    );
    doc.text(linhasFiltro, marginX, cursorY);
    cursorY += linhasFiltro.length * 4 + 2;
  }

  // Cards de Resumo (KPIs)
  if (payload.blocosResumo && payload.blocosResumo.length > 0) {
    const gap = 3;
    const qtd = payload.blocosResumo.length;
    const boxWidth = (pageWidth - marginX * 2 - gap * (qtd - 1)) / qtd;

    payload.blocosResumo.forEach((bloco, idx) => {
      const x = marginX + idx * (boxWidth + gap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(x, cursorY, boxWidth, 13, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text(bloco.label.toUpperCase(), x + 3, cursorY + 4.5);

      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(bloco.valor, x + 3, cursorY + 10);
    });

    cursorY += 17;
  }

  // Tabela Principal
  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, bottom: 14 },
    head: [payload.colunas],
    body: payload.linhas,
    foot: payload.rodapeTotais ? [payload.rodapeTotais] : undefined,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.5,
      cellPadding: 2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Página ${data.pageNumber} de ${pageCount}`,
        pageWidth - marginX,
        doc.internal.pageSize.getHeight() - 6,
        { align: 'right' }
      );
    },
  });

  return { doc, nomeArquivo: payload.nomeArquivo };
}