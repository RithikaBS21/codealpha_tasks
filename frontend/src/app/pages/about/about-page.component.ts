import { Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { BrandLogoComponent } from '../../components/brand-logo/brand-logo.component';

@Component({
  selector: 'app-about-page',
  standalone: true,
  imports: [MatIconModule, BrandLogoComponent],
  templateUrl: './about-page.component.html',
  styleUrl: './about-page.component.scss',
})
export class AboutPageComponent {}
