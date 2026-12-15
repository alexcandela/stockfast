import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { StockResponse } from '../interfaces/stock';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class StockService {
  constructor(private http: HttpClient) {}

  private apiUrl = environment.apiUrl;

  getStockData(): Observable<StockResponse> {
    return this.http.get<StockResponse>(`${this.apiUrl}/get-stock-data`);
  }
}
