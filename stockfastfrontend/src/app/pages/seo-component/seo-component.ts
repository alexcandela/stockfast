import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

/** Any Pro tool that is still not ready: the route gives the title. */
@Component({
  selector: 'app-seo-component',
  imports: [],
  templateUrl: './seo-component.html',
  styleUrl: './seo-component.scss',
})
export class SeoComponent {
  readonly title: string = inject(ActivatedRoute).snapshot.data['title'] ?? 'SEO';
}
