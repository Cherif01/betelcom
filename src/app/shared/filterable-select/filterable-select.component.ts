import {
  Component, Input, Output, EventEmitter, OnChanges,
  SimpleChanges, forwardRef, HostListener, ElementRef
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';

export interface SelectItem {
  value: any;
  label: string;
  sublabel?: string;
  badge?: string;
}

@Component({
  selector: 'app-filterable-select',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './filterable-select.component.html',
  styleUrl: './filterable-select.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => FilterableSelectComponent),
      multi: true
    }
  ]
})
export class FilterableSelectComponent implements ControlValueAccessor, OnChanges {
  @Input() items: SelectItem[] = [];
  @Input() placeholder = 'Sélectionner...';
  @Input() hasError = false;
  @Output() valueChange = new EventEmitter<any>();

  searchText = '';
  isOpen = false;
  selectedItem: SelectItem | null = null;
  disabled = false;

  private _value: any = null;
  private onChange: (value: any) => void = () => {};
  private onTouched: () => void = () => {};

  constructor(private el: ElementRef) {}

  get filteredItems(): SelectItem[] {
    if (!this.searchText.trim()) return this.items;
    const q = this.searchText.toLowerCase();
    return this.items.filter(i =>
      i.label.toLowerCase().includes(q) ||
      (i.sublabel ?? '').toLowerCase().includes(q) ||
      (i.badge ?? '').toLowerCase().includes(q)
    );
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['items'] && this._value != null) {
      this.selectedItem = this.items.find(i => i.value == this._value) ?? null;
    }
  }

  writeValue(value: any): void {
    this._value = value;
    this.selectedItem = this.items.find(i => i.value == value) ?? null;
  }

  registerOnChange(fn: (value: any) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(isDisabled: boolean): void { this.disabled = isDisabled; }

  toggle(): void {
    if (this.disabled) return;
    this.isOpen = !this.isOpen;
    if (this.isOpen) this.searchText = '';
    this.onTouched();
  }

  select(item: SelectItem): void {
    this.selectedItem = item;
    this._value = item.value;
    this.onChange(item.value);
    this.valueChange.emit(item.value);
    this.isOpen = false;
    this.searchText = '';
  }

  clear(event: MouseEvent): void {
    event.stopPropagation();
    this.selectedItem = null;
    this._value = null;
    this.onChange(null);
    this.valueChange.emit(null);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(e: MouseEvent): void {
    if (!this.el.nativeElement.contains(e.target)) {
      this.isOpen = false;
    }
  }
}
