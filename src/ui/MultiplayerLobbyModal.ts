import type { MultiplayerClient } from '@/network/MultiplayerClient';
import type { NetworkLobbyState } from '@/types/network.types';

export interface MultiplayerLobbyModalCallbacks {
  onVisibilityChanged?: (open: boolean) => void;
  onEnterMatchRequested?: () => void;
}

/**
 * Responsive HTML overlay modal hosted over the MainMenuScene canvas
 * providing real Create Room / Join by Code / Player List / Match Entry controls.
 */
export class MultiplayerLobbyModal {
  private readonly client: MultiplayerClient;
  private readonly callbacks: MultiplayerLobbyModalCallbacks;

  private overlayEl: HTMLDivElement | null = null;
  private nameInputEl: HTMLInputElement | null = null;
  private codeInputEl: HTMLInputElement | null = null;
  private errorEl: HTMLDivElement | null = null;
  private entryViewEl: HTMLDivElement | null = null;
  private roomViewEl: HTMLDivElement | null = null;
  private roomCodeValueEl: HTMLSpanElement | null = null;
  private copyBtnEl: HTMLButtonElement | null = null;
  private playerCountEl: HTMLSpanElement | null = null;
  private latencyEl: HTMLSpanElement | null = null;
  private playerListEl: HTMLUListElement | null = null;
  private syncNoticeEl: HTMLDivElement | null = null;
  private startMatchBtnEl: HTMLButtonElement | null = null;
  private serverBadgeEl: HTMLDivElement | null = null;
  private createBtnEl: HTMLButtonElement | null = null;
  private joinBtnEl: HTMLButtonElement | null = null;

  private unsubscribeState: (() => void) | null = null;
  private unsubscribeMatchEvents: (() => void) | null = null;
  private autoEnterTimerId: number | null = null;
  private isOpen = false;

  constructor(
    client: MultiplayerClient,
    callbacks: MultiplayerLobbyModalCallbacks = {},
  ) {
    this.client = client;
    this.callbacks = callbacks;
  }

  public open(): void {
    if (this.isOpen) {
      return;
    }

    this.isOpen = true;
    this.buildDom();
    this.unsubscribeState = this.client.subscribe((state) => this.renderState(state));
    this.unsubscribeMatchEvents = this.client.subscribeMatchEvents((event) => {
      if (event.type === 'match_started') {
        this.scheduleAutoEnter();
      } else if (event.type === 'disconnected') {
        this.clearAutoEnterTimer();
      }
    });
    this.callbacks.onVisibilityChanged?.(true);
  }

  public close(): void {
    if (!this.isOpen) {
      return;
    }

    this.isOpen = false;
    this.clearAutoEnterTimer();
    this.unsubscribeState?.();
    this.unsubscribeState = null;
    this.unsubscribeMatchEvents?.();
    this.unsubscribeMatchEvents = null;
    this.overlayEl?.remove();
    this.overlayEl = null;
    this.callbacks.onVisibilityChanged?.(false);
  }

  public getIsOpen(): boolean {
    return this.isOpen;
  }

  public destroy(): void {
    this.close();
  }

  private buildDom(): void {
    const overlay = document.createElement('div');
    overlay.className = 'dz-lobby-backdrop';

    const card = document.createElement('div');
    card.className = 'dz-lobby-card';

    const header = document.createElement('div');
    header.className = 'dz-lobby-header';

    const titleWrap = document.createElement('div');
    const title = document.createElement('h2');
    title.className = 'dz-lobby-title';
    title.textContent = 'ONLINE CO-OP LOBBY (2-4 PLAYERS)';

    const serverBadge = document.createElement('div');
    serverBadge.className = 'dz-lobby-server';
    this.serverBadgeEl = serverBadge;

    titleWrap.append(title, serverBadge);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'dz-btn dz-btn-ghost';
    closeBtn.textContent = 'CLOSE';
    closeBtn.addEventListener('click', () => this.close());

    header.append(titleWrap, closeBtn);

    const errorBox = document.createElement('div');
    errorBox.className = 'dz-lobby-error';
    errorBox.hidden = true;
    this.errorEl = errorBox;

    // Entry view (Create or Join)
    const entryView = document.createElement('div');
    entryView.className = 'dz-lobby-section';
    this.entryViewEl = entryView;

    const nameLabel = document.createElement('label');
    nameLabel.className = 'dz-field-label';
    nameLabel.textContent = 'SURVIVOR CALLSIGN';

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.maxLength = 16;
    nameInput.placeholder = 'Survivor';
    nameInput.value = localStorage.getItem('dz_callsign') ?? 'Survivor';
    nameInput.className = 'dz-input';
    nameInput.addEventListener('input', () => {
      localStorage.setItem('dz_callsign', nameInput.value);
    });
    this.nameInputEl = nameInput;

    const createBtn = document.createElement('button');
    createBtn.type = 'button';
    createBtn.className = 'dz-btn dz-btn-primary';
    createBtn.textContent = 'CREATE CO-OP ROOM';
    createBtn.addEventListener('click', () => {
      void this.client.createRoom(this.nameInputEl?.value ?? '');
    });
    this.createBtnEl = createBtn;

    const divider = document.createElement('div');
    divider.className = 'dz-divider';
    divider.textContent = 'OR JOIN EXISTING ROOM';

    const joinRow = document.createElement('div');
    joinRow.className = 'dz-join-row';

    const codeInput = document.createElement('input');
    codeInput.type = 'text';
    codeInput.maxLength = 6;
    codeInput.placeholder = 'ROOM CODE (E.G. K7M9P2)';
    codeInput.className = 'dz-input dz-input-code';
    codeInput.addEventListener('input', () => {
      codeInput.value = codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    });
    codeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        void this.client.joinRoomByCode(codeInput.value, this.nameInputEl?.value ?? '');
      }
    });
    this.codeInputEl = codeInput;

    const joinBtn = document.createElement('button');
    joinBtn.type = 'button';
    joinBtn.className = 'dz-btn dz-btn-secondary';
    joinBtn.textContent = 'JOIN ROOM';
    joinBtn.addEventListener('click', () => {
      void this.client.joinRoomByCode(
        this.codeInputEl?.value ?? '',
        this.nameInputEl?.value ?? '',
      );
    });
    this.joinBtnEl = joinBtn;

    joinRow.append(codeInput, joinBtn);
    entryView.append(nameLabel, nameInput, createBtn, divider, joinRow);

    // Connected Room view
    const roomView = document.createElement('div');
    roomView.className = 'dz-lobby-section';
    roomView.hidden = true;
    this.roomViewEl = roomView;

    const roomMeta = document.createElement('div');
    roomMeta.className = 'dz-room-meta';

    const codeBanner = document.createElement('div');
    codeBanner.className = 'dz-code-banner';
    const codeCaption = document.createElement('span');
    codeCaption.className = 'dz-code-caption';
    codeCaption.textContent = 'ROOM CODE';
    const codeValue = document.createElement('span');
    codeValue.className = 'dz-code-value';
    this.roomCodeValueEl = codeValue;
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'dz-btn dz-btn-ghost dz-btn-xs';
    copyBtn.textContent = 'COPY';
    copyBtn.addEventListener('click', () => {
      const code = this.roomCodeValueEl?.textContent ?? '';
      if (!code) {
        return;
      }
      void navigator.clipboard?.writeText(code).then(() => {
        if (this.copyBtnEl) {
          this.copyBtnEl.textContent = 'COPIED';
          window.setTimeout(() => {
            if (this.copyBtnEl) {
              this.copyBtnEl.textContent = 'COPY';
            }
          }, 1200);
        }
      });
    });
    this.copyBtnEl = copyBtn;
    codeBanner.append(codeCaption, codeValue, copyBtn);

    const roomStats = document.createElement('div');
    roomStats.className = 'dz-room-stats';
    const playerCountEl = document.createElement('span');
    this.playerCountEl = playerCountEl;
    const latencyEl = document.createElement('span');
    this.latencyEl = latencyEl;
    roomStats.append(playerCountEl, latencyEl);

    roomMeta.append(codeBanner, roomStats);

    const listHeader = document.createElement('div');
    listHeader.className = 'dz-field-label';
    listHeader.textContent = 'CONNECTED SURVIVORS';

    const playerList = document.createElement('ul');
    playerList.className = 'dz-player-list';
    this.playerListEl = playerList;

    const syncNotice = document.createElement('div');
    syncNotice.className = 'dz-sync-note';
    syncNotice.textContent = 'Connected to co-op lobby. Waiting for match start.';
    this.syncNoticeEl = syncNotice;

    const startMatchBtn = document.createElement('button');
    startMatchBtn.type = 'button';
    startMatchBtn.className = 'dz-btn dz-btn-primary';
    startMatchBtn.textContent = 'START MATCH';
    startMatchBtn.addEventListener('click', () => {
      const current = this.client.getState();
      if (current.roomStatus === 'playing') {
        this.clearAutoEnterTimer();
        this.callbacks.onEnterMatchRequested?.();
      } else if (this.client.isHost()) {
        this.client.startMatch();
      }
    });
    this.startMatchBtnEl = startMatchBtn;

    const leaveBtn = document.createElement('button');
    leaveBtn.type = 'button';
    leaveBtn.className = 'dz-btn dz-btn-danger';
    leaveBtn.textContent = 'LEAVE ROOM';
    leaveBtn.addEventListener('click', () => {
      this.clearAutoEnterTimer();
      void this.client.leaveRoom();
    });

    roomView.append(roomMeta, listHeader, playerList, syncNotice, startMatchBtn, leaveBtn);

    card.append(header, errorBox, entryView, roomView);
    overlay.append(card);
    document.body.append(overlay);
    this.overlayEl = overlay;
  }

  private scheduleAutoEnter(): void {
    this.clearAutoEnterTimer();
    const delayMs = this.client.isHost() ? 120 : 450;
    this.autoEnterTimerId = window.setTimeout(() => {
      this.autoEnterTimerId = null;
      if (this.isOpen && this.client.isConnected()) {
        this.callbacks.onEnterMatchRequested?.();
      }
    }, delayMs);
  }

  private clearAutoEnterTimer(): void {
    if (this.autoEnterTimerId !== null) {
      window.clearTimeout(this.autoEnterTimerId);
      this.autoEnterTimerId = null;
    }
  }

  private renderState(state: NetworkLobbyState): void {
    if (!this.overlayEl) {
      return;
    }

    if (this.serverBadgeEl) {
      this.serverBadgeEl.textContent = `SERVER: ${state.serverUrl}  •  ${state.status.toUpperCase()}`;
    }

    if (this.errorEl) {
      this.errorEl.textContent = state.errorMessage ?? '';
      this.errorEl.hidden = !state.errorMessage;
    }

    const isConnected = state.status === 'connected';
    const isConnecting = state.status === 'connecting';

    if (this.entryViewEl) {
      this.entryViewEl.hidden = isConnected;
    }
    if (this.roomViewEl) {
      this.roomViewEl.hidden = !isConnected;
    }

    if (this.createBtnEl) {
      this.createBtnEl.disabled = isConnecting;
      this.createBtnEl.textContent = isConnecting ? 'CONNECTING...' : 'CREATE CO-OP ROOM';
    }
    if (this.joinBtnEl) {
      this.joinBtnEl.disabled = isConnecting;
    }

    if (isConnected) {
      if (this.roomCodeValueEl) {
        this.roomCodeValueEl.textContent = state.roomCode;
      }
      if (this.playerCountEl) {
        this.playerCountEl.textContent = `PLAYERS: ${state.playerCount} / ${state.maxPlayers}`;
      }
      if (this.latencyEl) {
        this.latencyEl.textContent =
          state.latencyMs !== null ? `PING: ${state.latencyMs} ms` : 'PING: --';
      }

      const localPlayer = state.players.find(
        (p) => p.sessionId === state.localSessionId || (state.localPlayerId && p.id === state.localPlayerId),
      );
      const isHost = Boolean(localPlayer?.isHost);
      const isPlaying = state.roomStatus === 'playing';

      if (this.syncNoticeEl) {
        this.syncNoticeEl.className = isPlaying
          ? 'dz-sync-note dz-sync-note-active'
          : 'dz-sync-note';
        if (isPlaying) {
          this.syncNoticeEl.textContent = state.matchStartedBy
            ? `HOST (${state.matchStartedBy}) STARTED THE MATCH! ENTERING DEADZONE...`
            : 'MATCH IN PROGRESS — CLICK ENTER MATCH TO DEPLOY INTO SECTOR 04.';
        } else if (isHost) {
          this.syncNoticeEl.textContent =
            'You are the room host. Click START MATCH when your squad is ready.';
        } else {
          this.syncNoticeEl.textContent =
            'Connected to lobby. Waiting for the room host to start the match.';
        }
      }

      if (this.startMatchBtnEl) {
        if (isPlaying) {
          this.startMatchBtnEl.disabled = false;
          this.startMatchBtnEl.className = 'dz-btn dz-btn-primary';
          this.startMatchBtnEl.textContent = 'ENTER MATCH';
        } else if (isHost) {
          this.startMatchBtnEl.disabled = false;
          this.startMatchBtnEl.className = 'dz-btn dz-btn-primary';
          this.startMatchBtnEl.textContent = 'START MATCH';
        } else {
          this.startMatchBtnEl.disabled = true;
          this.startMatchBtnEl.className = 'dz-btn dz-btn-secondary';
          this.startMatchBtnEl.textContent = 'WAITING FOR HOST...';
        }
      }

      if (this.playerListEl) {
        this.playerListEl.replaceChildren();
        for (const player of state.players) {
          const item = document.createElement('li');
          item.className = 'dz-player-item';

          const left = document.createElement('span');
          left.className = 'dz-player-name';
          left.textContent = player.displayName;

          const right = document.createElement('span');
          right.className = 'dz-player-badges';

          const idBadge = document.createElement('span');
          idBadge.className = 'dz-badge dz-badge-muted';
          idBadge.textContent = player.id;
          right.append(idBadge);

          if (player.isHost) {
            const hostBadge = document.createElement('span');
            hostBadge.className = 'dz-badge dz-badge-host';
            hostBadge.textContent = 'HOST';
            right.append(hostBadge);
          }

          if (player.sessionId === state.localSessionId) {
            const selfBadge = document.createElement('span');
            selfBadge.className = 'dz-badge dz-badge-self';
            selfBadge.textContent = 'YOU';
            right.append(selfBadge);
          }

          item.append(left, right);
          this.playerListEl.append(item);
        }
      }
    }
  }
}
