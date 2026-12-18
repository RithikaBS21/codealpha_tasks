import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { LanguagesResponse } from '../models/language.model';
import {
  ApiErrorPayload,
  DetectRequest,
  DetectResponse,
  HealthStatus,
  TranslateRequest,
  TranslateResponse,
} from '../models/translation.model';

@Injectable({ providedIn: 'root' })
export class TranslationApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  getHealth(): Observable<HealthStatus> {
    return this.http
      .get<HealthStatus>(`${this.baseUrl}/health`)
      .pipe(catchError((err) => this.handleError(err)));
  }

  getLanguages(): Observable<LanguagesResponse> {
    return this.http
      .get<LanguagesResponse>(`${this.baseUrl}/languages`)
      .pipe(catchError((err) => this.handleError(err)));
  }

  translate(request: TranslateRequest): Observable<TranslateResponse> {
    return this.http
      .post<TranslateResponse>(`${this.baseUrl}/translate`, request)
      .pipe(catchError((err) => this.handleError(err)));
  }

  detectLanguage(request: DetectRequest): Observable<DetectResponse> {
    return this.http
      .post<DetectResponse>(`${this.baseUrl}/detect`, request)
      .pipe(catchError((err) => this.handleError(err)));
  }

  private handleError(error: HttpErrorResponse): Observable<never> {
    if (error.status === 0) {
      const payload: ApiErrorPayload = {
        status: 0,
        code: 'BACKEND_UNREACHABLE',
        message:
          'Unable to reach the VoiceBridge translation server. Please ensure the Spring Boot backend is running on port 8080.',
      };
      return throwError(() => payload);
    }

    const serverBody = error.error as Partial<ApiErrorPayload> | null;
    const payload: ApiErrorPayload = {
      status: error.status,
      code: serverBody?.code ?? `HTTP_${error.status}`,
      message:
        serverBody?.message ||
        error.message ||
        'An unexpected error occurred while communicating with the translation service.',
      details: serverBody?.details,
      timestamp: serverBody?.timestamp,
      path: serverBody?.path,
    };
    return throwError(() => payload);
  }
}
