import { NumVentas } from './num-ventas';

export interface Ingresos {
  netos: number;
  brutos: number;
  costes: number;
  margen_bruto: number;
  /** Null when the previous month has nothing to compare with */
  variacion_mes: number | null;
}

/** Units sold on one day ("YYYY-MM-DD"). */
export interface DailySales {
  sale_date: string;
  quantity: number;
}

export interface GeneralData {
  success: boolean;
  data: DailySales[];
  ingresos: Ingresos;
  numeroVentas: NumVentas;
  stockTotal: number;
}
