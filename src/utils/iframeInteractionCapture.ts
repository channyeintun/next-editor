import { IFRAME_INTERACTION_MESSAGE_TYPE } from "../core/src/utils/iframeInteractionProtocol";

export { IFRAME_INTERACTION_MESSAGE_TYPE };
export const IFRAME_NAVIGATION_COMMAND_MESSAGE_TYPE = "IFRAME_NAVIGATION_COMMAND";

interface IframeInteractionCaptureScriptOptions {
  includeMouseMove?: boolean;
  includeRouteChange?: boolean;
}

export function createIframeInteractionCaptureScript(
  setupMarker: string,
  options?: IframeInteractionCaptureScriptOptions,
): string {
  const includeMouseMove = options?.includeMouseMove ?? false;
  const includeRouteChange = options?.includeRouteChange ?? false;

  return `
    (function() {
      const marker = ${JSON.stringify(setupMarker)};
      const cleanupMarker = marker + ':cleanup';

      if (typeof window[cleanupMarker] === 'function') {
        window[cleanupMarker]();
      }

      if (window[marker]) return;
      window[marker] = true;

      const messageType = ${JSON.stringify(IFRAME_INTERACTION_MESSAGE_TYPE)};
      const navigationCommandMessageType = ${JSON.stringify(IFRAME_NAVIGATION_COMMAND_MESSAGE_TYPE)};
      const includeMouseMove = ${JSON.stringify(includeMouseMove)};
      const includeRouteChange = ${JSON.stringify(includeRouteChange)};
      const cleanupCallbacks = [];
      let pendingMouseMove = null;
      let mouseMoveFrame = 0;
      let lastMouseMoveSignature = '';
      // Every target that scrolled since the last frame, the page as one: a frame posts
      // each one, so a second scroller moving in the same frame (an inner pane and the page
      // under a smooth scrollIntoView, or synced panes) is not dropped.
      const pendingScrollTargets = new Set();
      let scrollFrame = 0;

      function addWindowListener(type, listener, options) {
        window.addEventListener(type, listener, options);
        cleanupCallbacks.push(function() {
          window.removeEventListener(type, listener, options);
        });
      }

      function addDocumentListener(type, listener, options) {
        document.addEventListener(type, listener, options);
        cleanupCallbacks.push(function() {
          document.removeEventListener(type, listener, options);
        });
      }

      function cleanupInteractionCapture() {
        while (cleanupCallbacks.length) {
          const cleanup = cleanupCallbacks.pop();

          try {
            cleanup();
          } catch {}
        }

        if (mouseMoveFrame) {
          window.cancelAnimationFrame(mouseMoveFrame);
          mouseMoveFrame = 0;
        }

        if (scrollFrame) {
          window.cancelAnimationFrame(scrollFrame);
          scrollFrame = 0;
        }

        pendingMouseMove = null;
        pendingScrollTargets.clear();

        try {
          delete window[marker];
          delete window[cleanupMarker];
        } catch {
          window[marker] = false;
          window[cleanupMarker] = undefined;
        }
      }

      window[cleanupMarker] = cleanupInteractionCapture;

      function getClassName(element) {
        const className = element.className;

        if (typeof className === 'string') {
          return className || undefined;
        }

        // SVG elements expose className as an SVGAnimatedString, which cannot be
        // structured-cloned through postMessage. Read the underlying string so
        // posting the interaction payload does not throw a DataCloneError.
        if (className && typeof className.baseVal === 'string') {
          return className.baseVal || undefined;
        }

        if (typeof element.getAttribute === 'function') {
          return element.getAttribute('class') || undefined;
        }

        return undefined;
      }

      function getTargetInfo(element) {
        return {
          tagName: element.tagName.toLowerCase(),
          id: element.id || undefined,
          testId:
            typeof element.getAttribute === 'function'
              ? element.getAttribute('data-testid') || undefined
              : undefined,
          className: getClassName(element),
        };
      }

      function getWindowSize() {
        const documentElement = document.documentElement || {};

        return {
          windowWidth: window.innerWidth || documentElement.clientWidth || 0,
          windowHeight: window.innerHeight || documentElement.clientHeight || 0,
        };
      }

      // The rrweb recorder in the same page masks password fields (its
      // default maskInputOptions is { password: true }), including one whose
      // type was later switched to text, which it marks data-rr-is-password.
      // Mask them here too, or the interaction track would store the plain
      // text that the DOM track hides.
      function isPasswordInput(target) {
        return (
          target instanceof HTMLInputElement &&
          (String(target.type).toLowerCase() === 'password' ||
            target.hasAttribute('data-rr-is-password'))
        );
      }

      function emit(type, target, data) {
        if (!(target instanceof Element)) {
          return;
        }

        window.parent.postMessage(
          {
            type: messageType,
            payload: {
              type,
              target: getTargetInfo(target),
              targetTag: target.tagName,
              data: Object.assign({}, getWindowSize(), data),
            },
          },
          '*',
        );
      }

      let lastRoute = null;

      function getCurrentRoute() {
        const pathname = window.location.pathname || '/';
        return pathname + (window.location.search || '') + (window.location.hash || '');
      }

      function emitRouteChange() {
        if (!includeRouteChange) {
          return;
        }

        const route = getCurrentRoute();
        if (route === lastRoute) {
          return;
        }

        lastRoute = route;
        window.parent.postMessage(
          {
            type: messageType,
            payload: {
              type: 'route_change',
              data: {
                href: window.location.href,
                pathname: window.location.pathname || '/',
                search: window.location.search || '',
                hash: window.location.hash || '',
                route,
              },
            },
          },
          '*',
        );
      }

      if (includeRouteChange) {
        const wrapHistoryMethod = (methodName) => {
          const originalMethod = window.history && window.history[methodName];

          if (typeof originalMethod !== 'function') {
            return;
          }

          const wrappedMethod = function() {
            const result = originalMethod.apply(this, arguments);
            emitRouteChange();
            return result;
          };

          window.history[methodName] = wrappedMethod;
          cleanupCallbacks.push(function() {
            if (window.history && window.history[methodName] === wrappedMethod) {
              window.history[methodName] = originalMethod;
            }
          });
        };

        wrapHistoryMethod('pushState');
        wrapHistoryMethod('replaceState');
        emitRouteChange();
        addWindowListener('load', emitRouteChange);
        addWindowListener('pageshow', emitRouteChange);
        addWindowListener('popstate', emitRouteChange);
        addWindowListener('hashchange', emitRouteChange);
      }

      addWindowListener('message', (event) => {
        if (event.source !== window.parent) {
          return;
        }

        const message = event.data || {};

        if (
          message.type === navigationCommandMessageType &&
          message.payload &&
          (message.payload.action === 'back' || message.payload.action === 'forward')
        ) {
          if (message.payload.action === 'back') {
            window.history.back();
          } else {
            window.history.forward();
          }
        }
      });

      // Only clicks, inputs, scrolls and pointer moves are posted: replay, the
      // cursor track and studio QA read nothing else, and hover, focus and key
      // events fired for every element the pointer crossed and every keystroke.
      addDocumentListener(
        'click',
        (event) => {
          emit('click', event.target, {
            clientX: event.clientX,
            clientY: event.clientY,
            buttons: event.buttons,
            button: event.button,
          });
        },
        true,
      );

      if (includeMouseMove) {
        const flushMouseMove = () => {
          mouseMoveFrame = 0;

          if (!pendingMouseMove) {
            return;
          }

          const nextMouseMove = pendingMouseMove;
          pendingMouseMove = null;

          const signature = [
            nextMouseMove.clientX,
            nextMouseMove.clientY,
            nextMouseMove.buttons,
            nextMouseMove.target.tagName,
          ].join(':');

          if (signature === lastMouseMoveSignature) {
            return;
          }

          lastMouseMoveSignature = signature;
          emit('mousemove', nextMouseMove.target, {
            clientX: nextMouseMove.clientX,
            clientY: nextMouseMove.clientY,
            buttons: nextMouseMove.buttons,
          });
        };

        // Cross-origin frames are the host's only source of these samples.
        // Keep button edges even if both happen between animation frames.
        const trackPoint = (event) => {
          if (!(event.target instanceof Element)) return;
          pendingMouseMove = {
            target: event.target,
            clientX: event.clientX,
            clientY: event.clientY,
            buttons: event.buttons,
          };
          if (event.type !== 'mousemove' && event.type !== 'pointermove') {
            if (mouseMoveFrame) window.cancelAnimationFrame(mouseMoveFrame);
            flushMouseMove();
          } else if (!mouseMoveFrame) {
            mouseMoveFrame = window.requestAnimationFrame(flushMouseMove);
          }
        };
        const prefix = 'PointerEvent' in window ? 'pointer' : 'mouse';
        for (const action of ['move', 'down', 'up']) {
          addDocumentListener(prefix + action, trackPoint, true);
        }
      }

      addDocumentListener(
        'input',
        (event) => {
          const target = event.target;

          // A <select> fires input too, and studio's preview.input sets one the
          // same way it fills a field; the QA gate looks for that interaction.
          if (
            target instanceof HTMLInputElement ||
            target instanceof HTMLTextAreaElement ||
            target instanceof HTMLSelectElement
          ) {
            emit('input', target, {
              // Same-length mask, as rrweb writes it.
              value: isPasswordInput(target) ? '*'.repeat(target.value.length) : target.value,
            });
          }
        },
        true,
      );

      // How far a scroller can scroll. The end of the page depends on the
      // preview's size, so the recording carries it for the QA gate to tell a
      // scroll that stopped at the end from one that fell short.
      function maxScroll(scrollSize, clientSize) {
        return Math.max(0, (scrollSize || 0) - (clientSize || 0));
      }

      function isDocumentScrollTarget(target) {
        return (
          target === document ||
          target === window ||
          target === document.body ||
          target === document.documentElement
        );
      }

      function flushScroll() {
        scrollFrame = 0;
        const targets = Array.from(pendingScrollTargets);
        pendingScrollTargets.clear();

        for (const nextTarget of targets) {
          if (nextTarget === document) {
            const scrollElement =
              document.scrollingElement || document.documentElement;
            emit('scroll', document.body, {
              scrollTop: scrollElement.scrollTop,
              scrollLeft: scrollElement.scrollLeft,
              maxScrollTop: maxScroll(scrollElement.scrollHeight, scrollElement.clientHeight),
              maxScrollLeft: maxScroll(scrollElement.scrollWidth, scrollElement.clientWidth),
              isDocument: true,
            });
          } else if (nextTarget instanceof Element) {
            emit('scroll', nextTarget, {
              scrollTop: nextTarget.scrollTop,
              scrollLeft: nextTarget.scrollLeft,
              maxScrollTop: maxScroll(nextTarget.scrollHeight, nextTarget.clientHeight),
              maxScrollLeft: maxScroll(nextTarget.scrollWidth, nextTarget.clientWidth),
              isDocument: false,
            });
          }
        }
      }

      addDocumentListener(
        'scroll',
        (event) => {
          const target = event.target;
          pendingScrollTargets.add(isDocumentScrollTarget(target) ? document : target);

          if (!scrollFrame) {
            scrollFrame = window.requestAnimationFrame(flushScroll);
          }
        },
        true,
      );
    })();
  `;
}
