import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Authservice } from '../services/authservice';

/** Pro pages: the other plans land on the page that explains Pro. */
export const proGuard: CanActivateFn = () =>
  inject(Authservice).getUserPlan()?.toLowerCase() === 'pro' || inject(Router).createUrlTree(['/stockfastpro']);
