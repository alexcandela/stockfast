import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class SettingsService {
  constructor(private http: HttpClient) {}

  private apiUrl = environment.apiUrl;

  getUserData() {
    return this.http.get<any>(`${this.apiUrl}/get-userdata`);
  }

  updateUserProfile(profileData: any) {
    return this.http.put<any>(`${this.apiUrl}/update-userdata`, profileData);
  }

  updateUserPassword(passwordData: any) {
    return this.http.put<any>(`${this.apiUrl}/update-password`, passwordData);
  }
}
