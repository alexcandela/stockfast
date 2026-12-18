import { Component, OnInit, signal } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { RouterLink, Router, ActivatedRoute } from '@angular/router';
import { NotificationService } from '../../core/services/notification-service';

import { Authservice } from '../../core/services/authservice';

@Component({
  selector: 'app-login-component',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login-component.html',
})
export class LoginComponent implements OnInit {
  loginForm: FormGroup;
  readonly loading = signal(false);

  constructor(
    private fb: FormBuilder,
    private authService: Authservice,
    private router: Router,
    private route: ActivatedRoute,
    private notificationService: NotificationService
  ) {
    this.loginForm = this.fb.group({
      email: ['', Validators.required],
      password: ['', Validators.required],
    });
  }

  submitData() {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.authService.login(this.loginForm.value).subscribe({
      next: (res) => {
        this.loading.set(false);
        if (res.success) {
          this.authService.setToken(res.token);
          if (this.authService.isTokenValid(res.token)) {
            this.router.navigate(['/general']);
            this.loginForm.reset();
          } else {
            console.error('Token inválido');
          }
        }
      },
      error: (err) => {
        this.loading.set(false);
        if (err.error?.error === 'Credenciales inválidas') {
          this.loginForm.setErrors({ invalid: true });
        } else {
          this.notificationService.error('Error al iniciar sesión');
        }
      },
    });
  }

  demo() {
    this.loginForm.setValue({ email: 'johndoe@gmail.com', password: 'St@ckfast19' });
    this.submitData();
  }

  ngOnInit(): void {
    if (this.authService.isLoggedIn()) {
      this.router.navigate(['/general']);
      return;
    }
    // Links like /login?demo=1 (e.g. from the portfolio) open the demo directly.
    if (this.route.snapshot.queryParamMap.has('demo')) {
      this.demo();
    }
  }
}
