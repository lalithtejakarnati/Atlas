/**
 * Phase 16: Collaborative Coding - Main Export
 */

// Types
export * from './types';

// Service functions
export {
  createCollabDocument,
  getCollabDocument,
  getRoomCollabDocuments,
  updateCollabDocument,
  deleteCollabDocument,
  saveYjsState,
  loadYjsState,
  createWebRTCSignal,
  getWebRTCSignals,
  deleteWebRTCSignals,
  deleteOldWebRTCSignals,
  upsertPresence,
  updatePresence,
  getPresence,
  removePresence,
  cleanupStalePresence,
  saveWhiteboardSnapshot,
  getWhiteboardSnapshots,
  getLatestWhiteboardSnapshot,
  getAIFacilitatorConfig,
  upsertAIFacilitatorConfig,
  createAIFacilitatorAction,
  getAIFacilitatorActions,
  markAIFacilitatorActionExecuted,
  runGroupAIFacilitator,
  generateGroupAISummary,
  generateGroupAISuggestions,
  getGroupAIContext,
  createCollabSession,
  getCollabSession,
  getRoomCollabSessions,
  updateCollabSession,
  startCollabSession,
  endCollabSession,
  subscribeToCollabEvents,
  unsubscribeFromCollabChannel,
} from './collab-service';

// Service types
export type {
  CreateCollabDocumentInput,
  UpdateCollabDocumentInput,
  CreateWebRTCSignalInput,
  PresenceUpdate,
  AIFacilitatorConfig,
  AIFacilitatorContext,
  CreateCollabSessionInput,
  CollabChannelConfig,
} from './types';