import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { StockCategoryService, StockCategory } from '../../_services/stock-category.service';

@Component({
  selector: 'app-categories-select',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './categories-select.component.html',
  styleUrl: './categories-select.component.scss',
})
export class CategoriesSelectComponent implements OnInit {
  categories: StockCategory[] = [];
  currentYear = new Date().getFullYear();

  constructor(
    private categoryService: StockCategoryService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.categories = this.categoryService.categories;
  }

  selectCategory(category: StockCategory): void {
    this.categoryService.selectCategory(category);
    this.router.navigate(['/stock/dashboard']);
  }

  goBack(): void {
    this.router.navigate(['/apps']);
  }
}
