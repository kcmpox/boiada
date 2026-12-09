import type { ModoExibicaoKmPdf } from './types';

interface SeletorModoKmPdfProps {
  valor: ModoExibicaoKmPdf;
  onChange: (novoModo: ModoExibicaoKmPdf) => void;
}

export function SeletorModoKmPdf({ valor, onChange }: SeletorModoKmPdfProps) {
  return (
    <div>
      <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
        Padronização de KM no PDF
      </label>
      <select
        value={valor}
        onChange={(e) => onChange(e.target.value as ModoExibicaoKmPdf)}
        className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
      >
        <option value="uma_perna">1 Perna (Só Ida — converte 2x ÷ 2)</option>
        <option value="ida_volta">2 Pernas (Ida e Volta — converte 1x × 2)</option>
        <option value="original">Original (como cadastrado: 1x / 2x)</option>
      </select>
    </div>
  );
}