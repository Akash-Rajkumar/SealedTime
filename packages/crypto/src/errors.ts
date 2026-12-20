export class NotImplemented extends Error {
  constructor(name: string) {
    super(`NotImplemented: ${name}`);
    this.name = 'NotImplemented';
  }
}

export class TimelockUnavailable extends Error {
  constructor(message = 'TimelockUnavailable: T2-1 drand timelock is not enabled') {
    super(message);
    this.name = 'TimelockUnavailable';
  }
}
