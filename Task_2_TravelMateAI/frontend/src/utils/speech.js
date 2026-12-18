/**
 * Browser Web Speech API utilities for optional voice input (SpeechRecognition)
 * and voice output (SpeechSynthesis).
 */

export function getSpeechRecognitionConstructor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported() {
  return Boolean(getSpeechRecognitionConstructor());
}

export function isSpeechSynthesisSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function getAvailableEnglishVoices() {
  if (!isSpeechSynthesisSupported()) return [];
  const voices = window.speechSynthesis.getVoices() || [];
  const englishVoices = voices.filter((v) => v.lang?.toLowerCase().startsWith('en'));
  return englishVoices.length > 0 ? englishVoices : voices;
}

export function speakText(text, { voiceURI, onStart, onEnd, onError } = {}) {
  if (!isSpeechSynthesisSupported() || !text) {
    onError?.('Text-to-speech is not supported in this browser.');
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-IN';
  utterance.rate = 1.0;

  if (voiceURI) {
    const match = window.speechSynthesis.getVoices().find((v) => v.voiceURI === voiceURI);
    if (match) utterance.voice = match;
  }

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onError?.('Audio playback stopped or failed.');

  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking() {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}
