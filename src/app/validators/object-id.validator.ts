import { OBJECT_ID_PATTERN } from '../models/object-id';

export function isValidObjectId(value: string): boolean {
  return typeof value === 'string' && OBJECT_ID_PATTERN.test(value);
}
