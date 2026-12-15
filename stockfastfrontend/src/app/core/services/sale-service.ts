import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Sale } from '../interfaces/sale';
import { Observable } from 'rxjs';
import { Venta, VentaResponse } from '../interfaces/venta';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class SaleService {
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) { }

  makeSale(sale: Sale): Observable<any> {
    return this.http.post(`${this.apiUrl}/make-sale`, sale);
  }

  deleteSale(saleId: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/delete-sale/${saleId}`);
  }
  
  updateSale(saleId: number, saleData: Partial<Sale>): Observable<any> {
    return this.http.put(`${this.apiUrl}/update-sale/${saleId}`, saleData);
  }  

  getSales(): Observable<VentaResponse> {
    return this.http.get<VentaResponse>(`${this.apiUrl}/getsales`);
  }
  
}
