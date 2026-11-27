/**
 * MathLive global configuration. Import this module instead of 'mathlive' so
 * the settings are applied once, at module load, before any <math-field> is
 * created. (Setting fontsDirectory inside a component effect was too late:
 * MathLive had already tried its default and logged a font load failure.)
 */
import { MathfieldElement } from 'mathlive';
import { ce } from './computeEngine';

// MathLive only defines the element in a real browser (not in unit tests).
if (MathfieldElement) {
  const baseUrl = import.meta.env.BASE_URL || '/';
  MathfieldElement.fontsDirectory = `${baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`}fonts`;
  MathfieldElement.soundsDirectory = null;
  // Share the app's single ComputeEngine instead of letting MathLive create one.
  (MathfieldElement as unknown as { computeEngine: unknown }).computeEngine = ce;
}

export { MathfieldElement };
