import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { SongService } from '../../../core/services/song.service';
import { FileDropDirective } from '../../../shared/directives/file-drop.directive';
import { SONG_AUDIO_EXTENSIONS, SongDetail as SongDetailModel } from '../../../models/song.model';

const MAX_AUDIO_SIZE = 10 * 1024 * 1024;

@Component({
  selector: 'app-song-detail',
  imports: [RouterLink, DatePipe, FileDropDirective],
  templateUrl: './song-detail.html',
  styleUrls: ['./song-detail.css', '../../admin/admin-shared.css'],
})
export class SongDetail implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly songService = inject(SongService);
  protected readonly auth = inject(AuthService);

  protected readonly songId = signal('');
  protected readonly song = signal<SongDetailModel | null>(null);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal('');
  protected readonly successMessage = signal('');

  protected readonly formOpen = signal(false);
  protected readonly formTitle = signal('');
  protected readonly formLyrics = signal('');
  protected readonly formErrors = signal<Record<string, string>>({});
  protected readonly formError = signal('');
  protected readonly saving = signal(false);
  protected readonly audioPreview = signal<string | null>(null);
  protected readonly audioName = signal('');
  protected readonly audioError = signal('');
  protected readonly removeAudioFlag = signal(false);

  protected readonly deleting = signal(false);
  protected readonly deleteOpen = signal(false);
  protected readonly deleteError = signal('');

  private selectedAudio: File | null = null;

  ngOnInit(): void {
    this.songId.set(this.route.snapshot.paramMap.get('songId') ?? '');
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.songService.getById(this.songId()).subscribe({
      next: (response) => {
        this.song.set(response.song);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.song.set(null);
        this.errorMessage.set(error.error?.message || 'Unable to load this song.');
      },
    });
  }

  protected audioFileName(path: string | null): string {
    if (!path) return '';
    return decodeURIComponent(path.split('/').pop() || path);
  }

  protected openEdit(): void {
    const current = this.song();
    if (!current) return;
    this.selectedAudio = null;
    this.formErrors.set({});
    this.formError.set('');
    this.audioPreview.set(null);
    this.audioName.set('');
    this.audioError.set('');
    this.removeAudioFlag.set(false);
    this.formTitle.set(current.title);
    this.formLyrics.set(current.lyrics);
    this.formOpen.set(true);
  }

  protected closeForm(): void {
    if (this.saving()) return;
    this.formOpen.set(false);
  }

  protected onTitleInput(event: Event): void {
    this.formTitle.set((event.target as HTMLInputElement).value);
    if (this.formErrors()['title']) this.clearFieldError('title');
  }

  protected onLyricsInput(event: Event): void {
    this.formLyrics.set((event.target as HTMLTextAreaElement).value);
    if (this.formErrors()['lyrics']) this.clearFieldError('lyrics');
  }

  private clearFieldError(field: string): void {
    this.formErrors.update((errors) => {
      const next = { ...errors };
      delete next[field];
      return next;
    });
    if (Object.keys(this.formErrors()).length === 0) this.formError.set('');
  }

  protected currentAudioUrl(): string | null {
    const preview = this.audioPreview();
    if (preview) return preview;
    const current = this.song();
    if (current?.audio && !this.removeAudioFlag()) return this.auth.fileUrl(current.audio);
    return null;
  }

  protected currentAudioName(): string {
    if (this.audioPreview()) return this.audioName();
    const current = this.song();
    if (current?.audio && !this.removeAudioFlag()) return this.audioFileName(current.audio);
    return '';
  }

  protected canRemoveAudio(): boolean {
    if (this.audioPreview()) return true;
    const current = this.song();
    return Boolean(current?.audio && !this.removeAudioFlag());
  }

  protected onAudioSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.audioError.set('');
    this.selectedAudio = null;
    this.audioPreview.set(null);
    this.audioName.set('');

    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const isAudio =
      file.type.startsWith('audio/') || SONG_AUDIO_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!isAudio) {
      this.audioError.set('Song audio must be an audio file (MP3, WAV, OGG, M4A, AAC or WEBM).');
      input.value = '';
      return;
    }
    if (file.size > MAX_AUDIO_SIZE) {
      this.audioError.set('Song audio is too large (maximum 10 MB).');
      input.value = '';
      return;
    }

    this.selectedAudio = file;
    this.removeAudioFlag.set(false);
    this.audioName.set(file.name);
    this.audioPreview.set(URL.createObjectURL(file));
  }

  protected removeAudio(): void {
    this.selectedAudio = null;
    this.audioName.set('');
    this.audioError.set('');
    this.audioPreview.set(null);
    this.removeAudioFlag.set(true);
    const input = document.getElementById('song-audio-input') as HTMLInputElement | null;
    if (input) input.value = '';
  }

  protected onFormSubmit(event: Event): void {
    event.preventDefault();
    this.submitForm();
  }

  protected submitForm(): void {
    if (this.saving()) return;
    const title = this.formTitle().trim();
    const lyrics = this.formLyrics().trim();
    const errors: Record<string, string> = {};
    if (!title) errors['title'] = 'Song title is required.';
    else if (title.length < 2) errors['title'] = 'Song title must be at least 2 characters.';
    else if (title.length > 120) errors['title'] = 'Song title must not exceed 120 characters.';
    if (!lyrics) errors['lyrics'] = 'Song lyrics are required.';
    if (Object.keys(errors).length > 0) {
      this.formErrors.set(errors);
      this.formError.set('Please check the form fields.');
      return;
    }

    const formData = new FormData();
    formData.append('title', title);
    formData.append('lyrics', lyrics);
    if (this.selectedAudio) formData.append('audio', this.selectedAudio);
    else if (this.removeAudioFlag()) formData.append('removeAudio', 'true');

    this.saving.set(true);
    this.formError.set('');
    this.formErrors.set({});
    this.successMessage.set('');
    this.errorMessage.set('');

    this.songService.update(this.songId(), formData).subscribe({
      next: (response) => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.selectedAudio = null;
        this.audioPreview.set(null);
        this.song.set(response.song);
        this.successMessage.set(response.message);
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        this.formError.set(error.error?.message || 'Unable to save this song.');
        if (error.error?.errors) this.formErrors.set(error.error.errors);
      },
    });
  }

  protected openDelete(): void {
    this.deleteError.set('');
    this.deleteOpen.set(true);
  }

  protected closeDelete(): void {
    if (this.deleting()) return;
    this.deleteOpen.set(false);
  }

  protected confirmDelete(): void {
    const current = this.song();
    if (!current || this.deleting()) return;
    this.deleting.set(true);
    this.deleteError.set('');
    this.successMessage.set('');
    this.errorMessage.set('');
    this.songService.delete(current.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.deleteOpen.set(false);
        this.router.navigate(['/songs']);
      },
      error: (error: HttpErrorResponse) => {
        this.deleting.set(false);
        this.deleteError.set(error.error?.message || 'Unable to delete this song.');
      },
    });
  }
}
