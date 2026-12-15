import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { HttpClient, HttpParams } from '@angular/common/http';
import { GeneralData } from '../interfaces/generaldata';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class GeneralDataService {
  constructor(private http: HttpClient) {}

  private apiUrl = environment.apiUrl;

  getGeneralData(filter: string): Observable<GeneralData> {
    let params = new HttpParams();
    if (filter !== 'total') {
      params = params.set('month', filter);
    }

    return this.http.get<GeneralData>(`${this.apiUrl}/getgeneraldata`, { params });
  }
}
