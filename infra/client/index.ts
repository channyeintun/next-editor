// Public exports for the host app.
export { default as AuthMenu } from "./auth/AuthMenu";
export { useAuth, useSignOut, useUpdateUsername, signInUrl, avatarProxyUrl } from "./auth/useAuth";
export {
  default as UploadLessonModal,
  preloadUploadLessonModal,
} from "./upload/LazyUploadLessonModal";
export type { UploadLessonModalProps } from "./upload/UploadLessonModal";
export { loadResumeIntent, clearResumeIntent } from "./upload/resumeIntent";
export type { ResumeIntent } from "./upload/resumeIntent";
export {
  useMyLesson,
  useMyLessons,
  usePublishFromLibrary,
  useUnpublishLesson,
  useDeleteLesson,
  useUpdateThumbnail,
  useUpdateLessonName,
} from "./library/useMyLessons";
export type { MyLessonResult } from "./library/useMyLessons";
export type { OwnedLesson } from "../db/types";
export { useAuthorProfile } from "./authors/useAuthorProfile";
export type { AuthorProfile } from "./authors/authorsApi";
export {
  createCollaborationRoom,
  claimCollaborationInvitation,
  closeCollaborationRoom,
  createCollaborationInvitation,
  downloadCollaborationAsset,
  exportCollaborationRoom,
  getCollaborationRoom,
  getCollaborationVoiceAvailability,
  initializeCollaborationTeachingSurfaces,
  listCollaborationInvitations,
  listCollaborationMembers,
  removeCollaborationMember,
  revokeCollaborationInvitation,
  updateCollaborationMemberRole,
  uploadCollaborationAsset,
} from "./collaboration/collaborationApi";
export type { AuthorSummary } from "../db/types";
export { useSearch } from "./search/useSearch";
export type { SearchPage, SearchResults } from "./search/searchApi";
export {
  useMyPlaylists,
  usePlaylistsForLesson,
  usePlaylistLessons,
  useCreatePlaylist,
  useUpdatePlaylist,
  useDeletePlaylist,
  useAddLessonToPlaylist,
  useAddLessonsToPlaylist,
  useRemoveLessonFromPlaylist,
  useSavePlaylistOrder,
} from "./playlists/usePlaylists";
export type { OwnedPlaylist, OwnedPlaylistWithMembership } from "../db/types";
export type { PlaylistSummary } from "../lessons/types";
export type { AddLessonsOutcome } from "./playlists/playlistsApi";
export { THUMBNAIL_ACCEPT } from "./upload/thumbnailConstraints";
export { prepareThumbnail } from "./upload/prepareThumbnail";
// The upload modal's two calls, for the studio workflow that drafts and
// publishes lessons with no modal open.
export { uploadLesson } from "./upload/uploadLesson";
export type { UploadLessonInput, UploadedLesson } from "./upload/uploadLesson";
export { publishLesson } from "./library/myLessonsApi";
export { addLessonsToPlaylist } from "./playlists/playlistsApi";
export { invalidateLessonDerivedQueries } from "./library/useMyLessons";
export { MAX_TITLE_CHARS, MAX_DESCRIPTION_CHARS } from "../lessons/metadataLimits";
export { useStudioCapabilities } from "./studio/useStudioCapabilities";
export type { StudioCapabilities } from "./studio/useStudioCapabilities";
export {
  athanLabErrorOf,
  athanLabVoiceSampleUrl,
  invalidateAthanLabAccount,
  useAthanLabKey,
  useAthanLabUsage,
  useAthanLabVoices,
  useRemoveAthanLabKey,
  useSaveAthanLabKey,
} from "./studio/athanlab";
export type {
  AthanLabError,
  AthanLabKeySaveResult,
  AthanLabKeyStatus,
  AthanLabUsage,
  AthanLabUsageReport,
  AthanLabVoice,
  AthanLabVoiceList,
} from "./studio/athanlab";
