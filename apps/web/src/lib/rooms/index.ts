/**
 * Phase 15: Learning Rooms - Main Export
 */

// Types
export * from './types';

// Service functions (re-export from room-service, but not the types to avoid duplicates)
export {
  createRoom,
  getRoom,
  getRooms,
  updateRoom,
  deleteRoom,
  getUserRooms,
  joinRoom,
  leaveRoom,
  getRoomMembers,
  getUserMembership,
  updateMembershipRole,
  updateMembershipStatus,
  updateNotificationLevel,
  markMessagesAsRead,
  createInvitation,
  getInvitations,
  acceptInvitation,
  declineInvitation,
  cancelInvitation,
  sendMessage,
  getMessages,
  editMessage,
  deleteMessage,
  createSession,
  getSession,
  getRoomSessions,
  getUpcomingSessions,
  updateSession,
  startSession,
  endSession,
  cancelSession,
  registerForSession,
  cancelRegistration,
  getSessionRegistrations,
  getUserRegistrations,
  submitSessionFeedback,
  createModerationAction,
  getModerationActions,
  createReport,
  getReports,
  resolveReport,
  subscribeToRoomMessages,
  subscribeToRoomMemberships,
  subscribeToRoomSessions,
  subscribeToUserInvitations,
} from './room-service';

// Service types (input types that are not in types.ts)
export type {
  CreateRoomInput,
  UpdateRoomInput,
  RoomFilters,
  CreateInvitationInput,
  SendMessageInput,
  GetMessagesInput,
  CreateSessionInput,
  CreateModerationActionInput,
  CreateReportInput,
} from './room-service';