import { MapSchema, Schema, type } from '@colyseus/schema';

export class PlayerState extends Schema {
  @type('string') id: string = '';
  @type('string') sessionId: string = '';
  @type('string') displayName: string = '';
  @type('boolean') isHost: boolean = false;
  @type('boolean') isConnected: boolean = true;
  @type('number') joinedAt: number = 0;
}

export class ZombieSurvivalState extends Schema {
  @type('string') roomCode: string = '';
  @type('string') status: string = 'lobby';
  @type('number') maxPlayers: number = 4;
  @type('number') playerCount: number = 0;
  @type('number') serverTime: number = 0;
  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
}
