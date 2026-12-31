/**
 * login.js - the login screen.
 * Client side validation, a loading state on the button, an inline error
 * message for bad credentials, and a redirect straight to the dashboard.
 */

import { login, session } from './api.js';
import { $, applyStoredTheme, toggleTheme, toast } from './ui.js';

applyStoredTheme();

const form = $('#login-form');
const usernameField = $('#username');
const passwordField = $('#password');
const errorBox = $('#form-error');
const submitButton = $('#submit-button');
const submitLabel = $('#submit-label');
const spinner = $('#submit-spinner');
const themeButton = $('#theme-toggle');

themeButton?.addEventListener('click', () => {
  const dark = toggleTheme();
  themeButton.setAttribute('aria-pressed', String(dark));
});

// Already signed in? Go straight through.
if (session.isAuthenticated) {
  location.replace(nextUrl());
}

function nextUrl() {
  const params = new URLSearchParams(location.search);
  const next = params.get('next');
  if (next && !next.includes('//')) return decodeURIComponent(next);
  return 'dashboard.html';
}

function showError(message) {
  errorBox.textContent = message;
  errorBox.classList.remove('hidden');
}

function clearError() {
  errorBox.textContent = '';
  errorBox.classList.add('hidden');
}

function setLoading(isLoading) {
  submitButton.disabled = isLoading;
  submitLabel.textContent = isLoading ? 'Signing in…' : 'Sign in';
  spinner.classList.toggle('hidden', !isLoading);
}

function validate() {
  const username = usernameField.value.trim();
  const password = passwordField.value;

  if (!username) return 'Enter your username.';
  if (username.length < 3) return 'That username looks too short.';
  if (!password) return 'Enter your password.';
  if (password.length < 5) return 'Passwords are at least 5 characters.';
  return null;
}

[usernameField, passwordField].forEach((field) => {
  field.addEventListener('input', () => {
    field.removeAttribute('aria-invalid');
    clearError();
  });
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearError();

  const problem = validate();
  if (problem) {
    showError(problem);
    (usernameField.value.trim() ? passwordField : usernameField).focus();
    return;
  }

  setLoading(true);
  try {
    await login(usernameField.value.trim(), passwordField.value);
    toast('Signed in', 'success', 1500);
    location.replace(nextUrl());
  } catch (error) {
    const message =
      error && error.status === 400
        ? 'That username and password do not match. Try one of the demo logins listed below.'
        : (error && error.message) || 'Something went wrong. Please try again.';
    showError(message);
    passwordField.value = '';
    passwordField.focus();
  } finally {
    setLoading(false);
  }
});

// Small touches from the query string, e.g. arriving after a logout.
const params = new URLSearchParams(location.search);
if (params.get('signedout')) toast('You have been signed out.', 'info', 2500);
if (params.get('expired')) showError('Your session expired. Please sign in again.');
