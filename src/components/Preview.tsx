import { useMemo } from "react";
import { PREVIEW_FRAME_TARGET } from "./preview/rrwebViewport";
import { PreviewChrome } from "./preview/PreviewChrome";
import { RuntimePreviewRenderer } from "./preview/RuntimePreviewRenderer";
import { usePreviewController } from "./preview/usePreviewController";
import { useCollapseTransition } from "../hooks/useCollapseTransition";
import { useNextEditorMetadata } from "../hooks/useNextEditorContext";
import { lazyWithRecovery } from "../routeRecovery";

const ApiClientPanel = lazyWithRecovery(() => import("./preview/ApiClientPanel"), "ApiClientPanel");

function Preview() {
  const controller = usePreviewController();
  const { isPlaying, currentRecording, isRecording } = useNextEditorMetadata();
  const samples = currentRecording?.cursorEvents;
  const teaching = useMemo(
    () =>
      samples?.some((sample) => sample.target?.id === PREVIEW_FRAME_TARGET && !!sample.pointing),
    [samples, samples?.length],
  );
  const isDocked = controller.panelMode === "docked";

  // Slide the docked panel open/closed. Floating is fixed (out of layout flow),
  // so it keeps its own mount/unmount + reposition transition. The slide is
  // disabled during playback so the recorded preview's cursor mapping — which
  // scales proportionally with the panel width — isn't disturbed mid-animation.
  const dockSlide = useCollapseTransition(!controller.isOpen, {
    enabled: isDocked && !isPlaying,
  });

  const isApiMode = controller.activeMode === "api";

  // Docked: render while open, and keep rendering through the slide-out
  // (`isMounted` stays true until the panel is offscreen). Floating mounts/unmounts
  // directly with `isOpen`.
  const shouldRender = isDocked ? dockSlide.isMounted || controller.isOpen : controller.isOpen;
  if (!shouldRender) {
    return null;
  }

  const previewRenderer = (
    <RuntimePreviewRenderer
      iframeRef={controller.iframeRef}
      replayContainerRef={controller.replayContainerRef}
      isRrwebReplayActive={controller.isRrwebReplayActive}
      disablePointerEvents={controller.disablePointerEvents}
      allowSameOrigin={controller.allowSameOriginPreview}
      // The API overlay below is opaque and only exists when the mode toggle
      // does, so focus and screen readers must skip the frame it covers.
      inert={controller.showModeToggle && isApiMode}
    />
  );

  return (
    <PreviewChrome
      containerRef={controller.containerRef}
      size={controller.size}
      mode={controller.panelMode}
      dockWidth={controller.dockWidth}
      teaching={teaching && !isRecording}
      // The transition hook intentionally lags expansion by one animation frame.
      // Honor the controlled open state immediately so runtime startup cannot
      // leave the first click mounted at width 0. The retained transition state
      // still keeps the panel expanded while a close animation begins.
      dockExpanded={controller.isOpen || dockSlide.isExpanded}
      dockAnimating={dockSlide.isAnimating}
      onClose={controller.handleClose}
      onFloat={controller.handleFloat}
      onDock={controller.handleDock}
      onBack={controller.handleBack}
      onForward={controller.handleForward}
      onRefresh={controller.handleReload}
      isRefreshing={controller.isRefreshing}
      onOpenConsole={controller.handleOpenConsole}
      onResizeStart={controller.handleResizeStart}
      onDockResizeStart={controller.handleDockResizeStart}
      onResizeStep={controller.handleResizeStep}
      onTransitionStart={controller.handleTransitionStart}
      onTransitionComplete={controller.handleTransitionComplete}
      previewAddressLabel={controller.previewAddressLabel}
      previewAddressTitle={controller.previewAddressTitle}
      previewTab={controller.previewTab}
      activeMode={controller.activeMode}
      showModeToggle={controller.showModeToggle}
      onModeChange={controller.setActiveMode}
    >
      {/* The iframe stays mounted and its `display` never changes — toggling that
          would reload the cross-origin runtime frame and lose its state. In API
          mode the panel sits on top as an opaque overlay instead.
          ApiClientPanel is likewise always kept mounted (once the lazy chunk
          loads) so that switching modes is instant — no blank-flash while the
          chunk or Suspense boundary resolves. */}
      {previewRenderer}
      {controller.showModeToggle && (
        <div className={`absolute inset-0 z-10${isApiMode ? "" : " invisible"}`}>
          <ApiClientPanel
            onSend={controller.sendApiClientRequest}
            runtimeReady={controller.isRuntimeReady}
            liveSendAvailable={controller.canSendApiRequest}
            onRequestTabChange={controller.recordApiClientTab}
            onInspectHistory={controller.recordApiClientInspect}
          />
        </div>
      )}
    </PreviewChrome>
  );
}

export default Preview;
