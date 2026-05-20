import type { ObjectId } from './object-id';

/**
 * The raw bytes of a single file at a single point in time. In Git, blobs
 * are content-addressed — two files with identical content share a single
 * blob, no matter where in the tree they live or how often they appear.
 */
export interface BlobObject {
  readonly type: 'blob';
  readonly id: ObjectId;
  readonly content: string;
  readonly size: number;
}
