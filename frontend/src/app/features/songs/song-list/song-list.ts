import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { SongService } from '../../../core/services/song.service';
import { FileDropDirective } from '../../../shared/directives/file-drop.directive';
import { SONG_AUDIO_EXTENSIONS, SongListItem } from '../../../models/song.model';

const MAX_AUDIO_SIZE = 10 * 1024 * 1024;

@Component({
  selector: 'app-song-list',
  imports: [RouterLink, DatePipe, FileDropDirective],
  templateUrl: './song-list.html',
  styleUrls: ['./song-list.css', '../../admin/admin-shared.css'],
})
export class SongList implements OnInit {
  private readonly songService = inject(SongService);
  protected readonly auth = inject(AuthService);

  protected readonly songs = signal<SongListItem[]>([]);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal('');
  protected readonly successMessage = signal('');
  protected readonly query = signal('');

  protected readonly audioCount = computed(() => this.songs().filter((song) => song.hasAudio).length);
  protected readonly filteredSongs = computed(() => {
    const term = this.query().trim().toLowerCase();
    if (!term) return this.songs();
    return this.songs().filter((song) => {
      const author = song.addedBy
        ? `${song.addedBy.firstName} ${song.addedBy.lastName} ${song.addedBy.email ?? ''}`
        : '';
      return song.title.toLowerCase().includes(term) || author.toLowerCase().includes(term);
    });
  });

  protected readonly formOpen = signal(false);
  protected readonly editingSong = signal<SongListItem | null>(null);
  protected readonly formTitle = signal('');
  protected readonly formLyrics = signal('');
  protected readonly formErrors = signal<Record<string, string>>({});
  protected readonly formError = signal('');
  protected readonly saving = signal(false);
  protected readonly audioPreview = signal<string | null>(null);
  protected readonly audioName = signal('');
  protected readonly audioError = signal('');
  protected readonly removeAudioFlag = signal(false);
  protected readonly loadingEdit = signal(false);

  protected readonly deletingSong = signal<SongListItem | null>(null);
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal('');

  private selectedAudio: File | null = null;

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.songService.list().subscribe({
      next: (response) => {
        this.songs.set(response.songs);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.errorMessage.set(error.error?.message || 'Unable to load songs. Please try again.');
      },
    });
  }

  protected onSearchInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected audioFileName(path: string | null): string {
    if (!path) return '';
    return decodeURIComponent(path.split('/').pop() || path);
  }

  protected openAdd(): void {
    this.resetFormState();
    this.editingSong.set(null);
    this.formOpen.set(true);
  }

  protected openEdit(song: SongListItem): void {
    if (this.loadingEdit()) return;
    this.loadingEdit.set(true);
    this.successMessage.set('');
    this.errorMessage.set('');
    this.songService.getById(song.id).subscribe({
      next: (response) => {
        this.loadingEdit.set(false);
        this.resetFormState();
        this.editingSong.set(response.song);
        this.formTitle.set(response.song.title);
        this.formLyrics.set(response.song.lyrics);
        this.formOpen.set(true);
      },
      error: (error: HttpErrorResponse) => {
        this.loadingEdit.set(false);
        this.errorMessage.set(error.error?.message || 'Unable to load this song.');
      },
    });
  }

  private resetFormState(): void {
    this.selectedAudio = null;
    this.formErrors.set({});
    this.formError.set('');
    this.audioPreview.set(null);
    this.audioName.set('');
    this.audioError.set('');
    this.removeAudioFlag.set(false);
  }

  protected closeForm(): void {
    if (this.saving()) return;
    this.formOpen.set(false);
    this.editingSong.set(null);
  }

  protected onTitleInput(event: Event): void {
    this.formTitle.set((event.target as HTMLTextAreaElement).value);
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
    const editing = this.editingSong();
    if (editing?.audio && !this.removeAudioFlag()) return this.auth.fileUrl(editing.audio);
    return null;
  }

  protected currentAudioName(): string {
    if (this.audioPreview()) return this.audioName();
    const editing = this.editingSong();
    if (editing?.audio && !this.removeAudioFlag()) return this.audioFileName(editing.audio);
    return '';
  }

  protected canRemoveAudio(): boolean {
    if (this.audioPreview()) return true;
    const editing = this.editingSong();
    return Boolean(editing?.audio && !this.removeAudioFlag());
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

    const editing = this.editingSong();
    this.saving.set(true);
    this.formError.set('');
    this.formErrors.set({});
    this.successMessage.set('');
    this.errorMessage.set('');

    const request = editing
      ? this.songService.update(editing.id, formData)
      : this.songService.create(formData);

    request.subscribe({
      next: (response) => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.editingSong.set(null);
        this.selectedAudio = null;
        this.audioPreview.set(null);
        this.successMessage.set(response.message);
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        this.formError.set(error.error?.message || 'Unable to save this song.');
        if (error.error?.errors) this.formErrors.set(error.error.errors);
      },
    });
  }

  protected openDelete(song: SongListItem): void {
    this.deleteError.set('');
    this.deletingSong.set(song);
  }

  protected closeDelete(): void {
    if (this.deleting()) return;
    this.deletingSong.set(null);
  }

  protected confirmDelete(): void {
    const song = this.deletingSong();
    if (!song || this.deleting()) return;
    this.deleting.set(true);
    this.deleteError.set('');
    this.successMessage.set('');
    this.errorMessage.set('');
    this.songService.delete(song.id).subscribe({
      next: (response) => {
        this.deleting.set(false);
        this.deletingSong.set(null);
        this.songs.update((list) => list.filter((current) => current.id !== song.id));
        this.successMessage.set(response.message);
      },
      error: (error: HttpErrorResponse) => {
        this.deleting.set(false);
        this.deleteError.set(error.error?.message || 'Unable to delete this song.');
      },
    });
  }
}
