import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { Authservice } from '../../core/services/authservice';
import { SettingsService } from '../../core/services/settings-service';
import { NotificationService } from '../../core/services/notification-service';

@Component({
  selector: 'app-ajustes-component',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './ajustes-component.html',
  styleUrls: ['./ajustes-component.scss'],
})
export class AjustesComponent implements OnInit {
  profileForm: FormGroup;
  passwordForm: FormGroup;

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly activeSection = signal('perfil');
  readonly sections = [
    { id: 'perfil', label: 'Perfil', icon: 'url(/assets/icons/user.svg)' },
    { id: 'seguridad', label: 'Seguridad', icon: 'url(/assets/icons/shield.svg)' },
    { id: 'plan', label: 'Plan y facturación', icon: 'url(/assets/icons/card.svg)' },
  ];

  readonly isPro = inject(Authservice).getUserPlan()?.toLowerCase() === 'pro';
  readonly features = [
    { label: 'Stock, lotes y ventas', included: true },
    { label: 'Beneficio de cada venta', included: true },
    { label: 'Estadísticas por producto y por lote', included: this.isPro },
    { label: 'Resumen de cualquier mes', included: this.isPro },
  ];

  constructor(
    private fb: FormBuilder,
    private settingsService: SettingsService,
    private notificationService: NotificationService
  ) {
    this.profileForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      last_name: ['', [Validators.required, Validators.minLength(2)]],
      username: ['', [Validators.required, Validators.minLength(3)]],
      email: ['', [Validators.required, Validators.email]],
    });

    // Formulario de contraseña
    this.passwordForm = this.fb.group(
      {
        current_password: ['', [Validators.required]],
        new_password: [
          '',
          [
            Validators.required,
            Validators.minLength(8),
            Validators.pattern(/^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/),
          ],
        ],
        confirm_password: [
          '',
          [
            Validators.required,
            Validators.minLength(8),
            Validators.pattern(/^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/),
          ],
        ],
      },
      { validators: this.passwordMatchValidator }
    );
  }

  ngOnInit(): void {
    this.loadUserData();

    // Limpiar error de duplicado cuando el usuario modifica el campo
    this.profileForm.get('username')?.valueChanges.subscribe(() => {
      if (this.profileForm.get('username')?.hasError('duplicate')) {
        this.profileForm.get('username')?.setErrors(null);
      }
    });

    this.profileForm.get('email')?.valueChanges.subscribe(() => {
      if (this.profileForm.get('email')?.hasError('duplicate')) {
        this.profileForm.get('email')?.setErrors(null);
      }
    });
  }

  /**
   * Cargar datos del usuario
   */
  loadUserData(): void {
    this.settingsService.getUserData().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (response) => {
        const user = response.user;
        this.profileForm.patchValue({
          name: user.name,
          last_name: user.last_name,
          username: user.username,
          email: user.email,
        });
      },
      error: (error) => {
        this.notificationService.error('Error al cargar tus datos');
        console.error('Error al cargar datos del usuario:', error);
      },
    });
  }

  /**
   * Actualizar perfil del usuario
   */
  updateProfile(): void {
    this.profileForm.markAllAsTouched();

    if (this.profileForm.valid) {
      const profileData = this.profileForm.value;

      this.saving.set(true);
      this.settingsService.updateUserProfile(profileData).pipe(finalize(() => this.saving.set(false))).subscribe({
        next: () => {
          this.notificationService.success('Perfil actualizado correctamente');
        },
        error: (error) => {
          console.error('Error al actualizar perfil:', error);

          if (error.status === 422 && error.error.errors) {
            const errors = error.error.errors;

            // Establecer error personalizado en el campo username
            if (errors.username) {
              this.profileForm.get('username')?.setErrors({ duplicate: true });
            }

            // Establecer error personalizado en el campo email
            if (errors.email) {
              this.profileForm.get('email')?.setErrors({ duplicate: true });
            }
          } else if (error.status === 403) {
            this.notificationService.error(error.error.error);
          } else {
            this.notificationService.error('Error al actualizar el perfil');
          }
        },
      });
    } else {
      this.notificationService.error('Por favor, completa todos los campos correctamente');
    }
  }

  /**
   * Cambiar contraseña
   */
  changePassword(): void {
    if (this.passwordForm.valid) {
      const passwordData = {
        current_password: this.passwordForm.value.current_password,
        new_password: this.passwordForm.value.new_password,
      };

      this.saving.set(true);
      this.settingsService.updateUserPassword(passwordData).pipe(finalize(() => this.saving.set(false))).subscribe({
        next: () => {
          this.notificationService.success('Contraseña actualizada correctamente');
          this.passwordForm.reset();
        },
        error: (error) => {
          if (error.error.message === 'La contraseña es incorrecta.') {
            this.passwordForm.get('current_password')?.setErrors({ incorrect: true });
          } else if (error.status === 403) {
            this.notificationService.error(error.error.error);
          } else {
            this.notificationService.error('Error al actualizar la contraseña');
          }
        },
      });
    } else {
      this.passwordForm.markAllAsTouched();
    }
  }

  /**
   * Validador personalizado para confirmar que las contraseñas coincidan
   */
  passwordMatchValidator(group: FormGroup): { [key: string]: boolean } | null {
    const password = group.get('new_password')?.value;
    const confirmPassword = group.get('confirm_password')?.value;
    return password === confirmPassword ? null : { passwordMismatch: true };
  }

  /** Field with an error the user should already see. */
  invalid(form: FormGroup, field: string): boolean {
    const control = form.get(field);
    return !!control?.touched && control.invalid;
  }
}
