import { Directive, ElementRef, inject, input, signal } from '@angular/core';

@Directive({
  selector: '[appFileDrop]',
  host: {
    '[class.file-drop-active]': 'dragging()',
    '(dragenter)': 'onDragEnter($event)',
    '(dragover)': 'onDragOver($event)',
    '(dragleave)': 'onDragLeave($event)',
    '(drop)': 'onDrop($event)',
  },
})
export class FileDropDirective {
  readonly appFileDropInput = input.required<HTMLInputElement>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private dragDepth = 0;
  protected readonly dragging = signal(false);

  protected onDragEnter(event: DragEvent): void {
    if (!this.hasFiles(event)) return;
    event.preventDefault();
    this.dragDepth++;
    this.dragging.set(true);
  }

  protected onDragOver(event: DragEvent): void {
    if (!this.hasFiles(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  }

  protected onDragLeave(event: DragEvent): void {
    if (!this.hasFiles(event)) return;
    this.dragDepth = Math.max(0, this.dragDepth - 1);
    if (this.dragDepth === 0) this.dragging.set(false);
  }

  protected onDrop(event: DragEvent): void {
    if (!this.hasFiles(event)) return;
    event.preventDefault();
    this.dragDepth = 0;
    this.dragging.set(false);

    const files = event.dataTransfer?.files;
    if (!files || files.length === 0) return;

    const input = this.appFileDropInput();
    if (!input) return;

    const transfer = new DataTransfer();
    for (let i = 0; i < files.length; i++) {
      transfer.items.add(files[i]);
    }
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  private hasFiles(event: DragEvent): boolean {
    return Boolean(event.dataTransfer && Array.from(event.dataTransfer.types).includes('Files'));
  }
}
