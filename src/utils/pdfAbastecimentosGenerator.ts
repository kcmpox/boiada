import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export type TipoRelatorioAbastecimentos =
  | 'historico_abastecimentos'
  | 'consumo_frota'
  | 'por_responsavel'
  | 'media_litro_km';

export interface TabelaSecundariaPdf {
  titulo: string;
  colunas: string[];
  linhas: (string | number)[][];
  rodapeTotais?: (string | number)[];
}

export interface PayloadGeracaoPdfAbastecimentos {
  tipo: TipoRelatorioAbastecimentos;
  titulo: string;
  subtitulo?: string;
  orientacao: 'portrait' | 'landscape';
  nomeArquivo: string;
  filtrosResumo: string[];
  blocosResumo?: { label: string; valor: string }[];
  colunas: string[];
  linhas: (string | number)[][];
  rodapeTotais?: (string | number)[];
  tabelasExtras?: TabelaSecundariaPdf[];
  notaRodape?: string;
}

export function gerarDocumentoPdfAbastecimentos(
  payload: PayloadGeracaoPdfAbastecimentos
): {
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

  // Cabeçalho Institucional
  doc.setFillColor(15, 23, 42);
  doc.rect(marginX, 10, pageWidth - marginX * 2, 16, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('BACCHIEGA TRANSPORTE', marginX + 4, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(payload.titulo.toUpperCase(), marginX + 4, 22.5);

  doc.setFontSize(8);
  doc.text(
    `Emitido em: ${new Date().toLocaleString('pt-BR')}`,
    pageWidth - marginX - 4,
    17,
    { align: 'right' }
  );

  if (payload.subtitulo) {
    doc.text(payload.subtitulo, pageWidth - marginX - 4, 22.5, {
      align: 'right',
    });
  }

  let cursorY = 31;

  if (payload.filtrosResumo.length > 0) {
    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const filtrosFormatados = payload.filtrosResumo
      .join(' | ')
      .replace(/\s*•\s*/g, ' | ');
    const linhasFiltro = doc.splitTextToSize(
      `Filtros: ${filtrosFormatados}`,
      pageWidth - marginX * 2
    );
    doc.text(linhasFiltro, marginX, cursorY);
    cursorY += linhasFiltro.length * 4 + 2;
  }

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
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text(bloco.label.toUpperCase(), x + 2.5, cursorY + 4.5);

      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(bloco.valor, x + 2.5, cursorY + 10);
    });

    cursorY += 17;
  }

  const renderizarTabela = (
    startY: number,
    colunas: string[],
    linhas: (string | number)[][],
    rodape?: (string | number)[]
  ) => {
    autoTable(doc, {
      startY,
      margin: { left: marginX, right: marginX, bottom: 14 },
      head: [colunas],
      body: linhas,
      foot: rodape ? [rodape] : undefined,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 7,
        cellPadding: 1.6,
        halign: 'left',
        valign: 'middle',
        overflow: 'linebreak',
        textColor: [30, 41, 59],
        lineColor: [203, 213, 225],
        lineWidth: 0.1,
      },
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'left',
      },
      footStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        halign: 'left',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
    });

    return (doc as any).lastAutoTable?.finalY || startY + 20;
  };

  cursorY = renderizarTabela(
    cursorY,
    payload.colunas,
    payload.linhas,
    payload.rodapeTotais
  );

  // Tabelas Extras (ex.: Detalhamento Trecho a Trecho após o Resumo por Caminhão)
  if (payload.tabelasExtras && payload.tabelasExtras.length > 0) {
    for (const extra of payload.tabelasExtras) {
      cursorY += 6;
      if (cursorY > doc.internal.pageSize.getHeight() - 30) {
        doc.addPage();
        cursorY = 14;
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(extra.titulo, marginX, cursorY);
      cursorY += 2.5;

      cursorY = renderizarTabela(
        cursorY,
        extra.colunas,
        extra.linhas,
        extra.rodapeTotais
      );
    }
  }

  if (payload.notaRodape) {
    cursorY += 5;
    if (cursorY > doc.internal.pageSize.getHeight() - 16) {
      doc.addPage();
      cursorY = 14;
    }
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    const notas = doc.splitTextToSize(
      payload.notaRodape,
      pageWidth - marginX * 2
    );
    doc.text(notas, marginX, cursorY);
  }

  // Numeração de páginas em todas as folhas
  const totalPaginas = doc.getNumberOfPages();
  for (let p = 1; p <= totalPaginas; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Página ${p} de ${totalPaginas}`,
      pageWidth - marginX,
      doc.internal.pageSize.getHeight() - 6,
      { align: 'right' }
    );
  }

  return { doc, nomeArquivo: payload.nomeArquivo };
}