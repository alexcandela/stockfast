import { Injectable } from '@angular/core';
import { Purchase } from '../interfaces/purchase';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class PurchaseService {
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) { }

  crearLote(purchase: Purchase): Observable<any> {
    return this.http.post(`${this.apiUrl}/crear-lote`, purchase);
  }
}
