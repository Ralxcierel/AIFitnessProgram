import { Directive, ElementRef, forwardRef, inject, input } from '@angular/core';
import { NG_VALIDATORS, ValidationErrors, Validator } from '@angular/forms';

/** Keep the native number input and limit edits to unsigned whole numbers or decimals. */
@Directive({
  selector: 'input[type=number][numericEntry]',
  providers: [{ provide: NG_VALIDATORS, useExisting: forwardRef(() => NumericEntry), multi: true }],
  host: {
    '(keydown)': 'filterKey($event)',
    '(beforeinput)': 'filterEdit($event)',
    '(paste)': 'filterPaste($event)',
    '(drop)': 'filterDrop($event)',
  },
})
export class NumericEntry implements Validator {
  readonly numericEntry = input<'integer' | 'decimal'>('integer');
  private readonly field = inject<ElementRef<HTMLInputElement>>(ElementRef);

  filterKey(event: KeyboardEvent): void {
    if (
      event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey && !event.isComposing
    ) {
      this.filterText(event, event.key);
    }
  }

  filterEdit(event: InputEvent): void {
    this.filterText(event, event.data);
  }

  filterPaste(event: ClipboardEvent): void {
    this.filterText(event, event.clipboardData?.getData('text/plain'));
  }

  filterDrop(event: DragEvent): void {
    this.filterText(event, event.dataTransfer?.getData('text/plain'));
  }

  validate(): ValidationErrors | null {
    const { value, validity } = this.field.nativeElement;
    return validity.badInput || !this.accepts(value) ? { numericEntry: true } : null;
  }

  private filterText(event: Event, text: string | null | undefined): void {
    if (text != null && !this.accepts(text)) event.preventDefault();
  }

  private accepts(text: string): boolean {
    const pattern = this.numericEntry() === 'decimal' ? /^\d*(?:\.\d*)?$/ : /^\d*$/;
    return pattern.test(text);
  }
}
