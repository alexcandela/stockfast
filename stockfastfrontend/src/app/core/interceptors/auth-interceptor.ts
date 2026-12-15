import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Authservice } from '../services/authservice';

/** Adds the JWT to every API request when the user has a token. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(Authservice).getToken();
  if (!token) {
    return next(req);
  }
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
