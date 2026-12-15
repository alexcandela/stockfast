export interface ProductVentas {
  name: string;
  quantity: number;
}

export interface NumVentas {
  quantity: number;
  product: ProductVentas;
  /** Up to 5, most sold first */
  top: ProductVentas[];
  variacion_mes: number | null;
}