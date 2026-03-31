import { Directive, ElementRef, HostListener, OnInit, Input, forwardRef } from '@angular/core';
import { NG_VALUE_ACCESSOR, ControlValueAccessor } from '@angular/forms';

@Directive({
  selector: '[appFormatNumber]',
  standalone: true,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => FormatNumberDirective),
      multi: true
    }
  ]
})
export class FormatNumberDirective implements ControlValueAccessor, OnInit {
  @Input() appFormatNumber: 'currency' | 'number' = 'number';
  @Input() suffix: string = '';
  @Input() decimals: number = 0;

  private onChange: (value: any) => void = () => {};
  private onTouched: () => void = () => {};

  constructor(private el: ElementRef<HTMLInputElement>) {}

  ngOnInit(): void {
    // Appliquer le style initial
    this.el.nativeElement.style.textAlign = 'right';
  }

  // Écrire la valeur dans l'input (depuis le FormControl)
  writeValue(value: any): void {
    if (value !== null && value !== undefined && value !== '') {
      this.el.nativeElement.value = this.formatNumber(value);
    } else {
      this.el.nativeElement.value = '';
    }
  }

  registerOnChange(fn: any): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: any): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.el.nativeElement.disabled = isDisabled;
  }

  @HostListener('input', ['$event'])
  onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    let rawValue = this.unformatNumber(input.value);

    // Garder seulement les chiffres et le point décimal si autorisé
    if (this.decimals > 0) {
      rawValue = rawValue.replace(/[^0-9.]/g, '');
      // Garder un seul point décimal
      const parts = rawValue.split('.');
      if (parts.length > 2) {
        rawValue = parts[0] + '.' + parts.slice(1).join('');
      }
    } else {
      rawValue = rawValue.replace(/[^0-9]/g, '');
    }

    // Convertir en nombre
    const numericValue = rawValue === '' ? null : parseFloat(rawValue);

    // Mettre à jour le FormControl avec la valeur numérique
    this.onChange(numericValue);

    // Formater l'affichage
    if (rawValue !== '') {
      const cursorPosition = input.selectionStart || 0;
      const oldLength = input.value.length;

      input.value = this.formatNumber(rawValue);

      // Ajuster la position du curseur
      const newLength = input.value.length;
      const diff = newLength - oldLength;
      const newPosition = Math.max(0, cursorPosition + diff);

      // Restaurer la position du curseur
      setTimeout(() => {
        input.setSelectionRange(newPosition, newPosition);
      }, 0);
    }
  }

  @HostListener('blur')
  onBlur(): void {
    this.onTouched();
    // Reformater proprement à la perte de focus
    const rawValue = this.unformatNumber(this.el.nativeElement.value);
    if (rawValue !== '') {
      this.el.nativeElement.value = this.formatNumber(rawValue);
    }
  }

  @HostListener('focus')
  onFocus(): void {
    // Sélectionner tout le texte au focus pour faciliter la modification
    setTimeout(() => {
      this.el.nativeElement.select();
    }, 0);
  }

  // Formater le nombre avec séparateurs de milliers
  private formatNumber(value: string | number): string {
    if (value === null || value === undefined || value === '') {
      return '';
    }

    let numValue: number;
    if (typeof value === 'string') {
      numValue = parseFloat(value.replace(/[^0-9.]/g, ''));
    } else {
      numValue = value;
    }

    if (isNaN(numValue)) {
      return '';
    }

    // Formater avec séparateurs de milliers (espace)
    const parts = numValue.toFixed(this.decimals).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

    let formatted = this.decimals > 0 ? parts.join(',') : parts[0];

    // Ajouter le suffixe si défini
    if (this.suffix) {
      formatted += ' ' + this.suffix;
    }

    return formatted;
  }

  // Enlever le formatage pour récupérer le nombre brut
  private unformatNumber(value: string): string {
    if (!value) return '';
    // Enlever les espaces, le suffixe, et remplacer la virgule par un point
    return value
      .replace(new RegExp(this.suffix, 'g'), '')
      .replace(/\s/g, '')
      .replace(',', '.')
      .trim();
  }
}
