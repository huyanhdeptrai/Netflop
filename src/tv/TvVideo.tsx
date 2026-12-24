import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Play } from 'lucide-react';

interface TvVideoProps {
  src: string;
  /** Giây bắt đầu (xem tiếp) */
  start: number;
  onTime: (seconds: number) => void;
  /** Không phát được bằng cách nào: trang sẽ quay về trình phát nhúng */
  onFail: () => void;
}

const BACK_KEYS = [27, 461, 10009]; // Esc, LG, Samsung
const STEP = 10;

const clock = (s: number) => {
  const t = Math.max(0, Math.floor(s || 0));
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  const h = Math.floor(t / 3600);
  return `${h ? `${h}:` : ''}${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)}`;
};

/**
 * Trình phát riêng cho TV. Trình phát nhúng của các nguồn cần Chrome 80 trở lên và không nhận
 * phím remote, còn cái này chạy được từ Chrome 38: OK = phát / dừng, trái / phải = tua.
 */
const TvVideo: React.FC<TvVideoProps> = ({ src, start, onTime, onFail }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const seekRef = useRef<{ to: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const callbacks = useRef({ onTime, onFail });
  callbacks.current = { onTime, onFail };

  const [paused, setPaused] = useState(true);
  const [waiting, setWaiting] = useState(true);
  const [time, setTime] = useState(start);
  const [duration, setDuration] = useState(0);
  const [showBar, setShowBar] = useState(true);
  const [activity, setActivity] = useState(0);

  useEffect(() => {
    const video = videoRef.current!;
    let hls: any = null;
    let closed = false;
    let triedHls = false;
    let recovered = false;

    const play = () => {
      const p = video.play() as Promise<void> | undefined; // Chrome < 50 không trả Promise
      if (p && p.catch) p.catch(() => {});
    };

    const startHls = () => {
      triedHls = true;
      import('hls.js/light')
        .then(({ default: Hls }) => {
          if (closed) return;
          if (!Hls.isSupported()) return callbacks.current.onFail();
          // TV ít RAM: không dùng worker, giữ bộ đệm nhỏ
          hls = new Hls({ enableWorker: false, maxBufferLength: 30, maxMaxBufferLength: 60, backBufferLength: 30 });
          hls.on(Hls.Events.ERROR, (_: unknown, data: any) => {
            if (!data.fatal || closed) return;
            if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !recovered) {
              recovered = true;
              hls.recoverMediaError();
            } else {
              callbacks.current.onFail();
            }
          });
          hls.on(Hls.Events.MANIFEST_PARSED, play);
          hls.loadSource(src);
          hls.attachMedia(video);
        })
        .catch(() => !closed && callbacks.current.onFail());
    };

    let stuckTimer: ReturnType<typeof setTimeout> | undefined;
    const onError = () => {
      if (closed || triedHls) return; // hls.js tự báo lỗi riêng
      clearTimeout(stuckTimer);
      video.removeAttribute('src');
      startHls();
    };
    let resumed = false;
    const onMeta = () => {
      clearTimeout(stuckTimer);
      setDuration(video.duration || 0);
      if (!resumed && start > 5 && (!video.duration || start < video.duration - 30)) video.currentTime = start;
      resumed = true;
    };

    video.addEventListener('error', onError);
    video.addEventListener('loadedmetadata', onMeta);
    // TV Samsung / LG phát HLS bằng chip giải mã sẵn có, mượt hơn; không có thì dùng hls.js
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = src;
      play();
      // Có TV nhận là phát được nhưng đứng im, không báo lỗi
      stuckTimer = setTimeout(onError, 12000);
    } else {
      startHls();
    }

    return () => {
      closed = true;
      clearTimeout(stuckTimer);
      if (seekRef.current) clearTimeout(seekRef.current.timer);
      seekRef.current = null;
      video.removeEventListener('error', onError);
      video.removeEventListener('loadedmetadata', onMeta);
      if (hls) hls.destroy();
      video.removeAttribute('src');
      video.load();
    };
  }, [src]);

  // Đang phát mà không bấm gì thì ẩn thanh thời gian
  useEffect(() => {
    setShowBar(true);
    if (paused) return;
    const timer = setTimeout(() => setShowBar(false), 4000);
    return () => clearTimeout(timer);
  }, [paused, activity]);

  const toggle = () => {
    const video = videoRef.current;
    if (!video) return;
    setActivity((n) => n + 1);
    if (video.paused) {
      const p = video.play() as Promise<void> | undefined;
      if (p && p.catch) p.catch(() => {});
    } else {
      video.pause();
    }
  };

  /** Giữ phím để tua xa: chỉ nhảy thật khi đã ngừng bấm, đỡ phải tải lại liên tục */
  const seekTo = (to: number) => {
    const video = videoRef.current;
    if (!video || !video.duration) return;
    const target = Math.max(0, Math.min(video.duration - 2, to));
    if (seekRef.current) clearTimeout(seekRef.current.timer);
    setTime(target);
    setActivity((n) => n + 1);
    seekRef.current = {
      to: target,
      timer: setTimeout(() => {
        seekRef.current = null;
        video.currentTime = target;
      }, 500),
    };
  };
  const seekBy = (delta: number) => seekTo((seekRef.current ? seekRef.current.to : videoRef.current?.currentTime || 0) + delta);

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const code = e.keyCode;
    const step = e.repeat ? STEP * 3 : STEP;
    const filled = document.querySelector('.nf-player.nf-fill');
    if (code === 13 || code === 32 || code === 10252) toggle();
    else if (code === 415) videoRef.current?.paused && toggle();
    else if (code === 19 || code === 413) !videoRef.current?.paused && toggle();
    else if (code === 37 || code === 412) seekBy(-step);
    else if (code === 39 || code === 417) seekBy(step);
    else if (BACK_KEYS.indexOf(code) !== -1 && filled) filled.classList.remove('nf-fill');
    else return;
    e.preventDefault();
  };

  const onBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    seekTo(((e.clientX - r.left) / r.width) * duration);
  };

  return (
    <div
      tabIndex={0}
      role="button"
      data-tv-keys=""
      aria-label={paused ? 'Phát phim' : 'Tạm dừng'}
      onClick={toggle}
      onKeyDown={onKeyDown}
      onMouseMove={() => !showBar && setActivity((n) => n + 1)}
      className="nf-tv-video w-full h-full bg-black"
    >
      <video
        ref={videoRef}
        playsInline
        className="w-full h-full"
        onPlay={() => setPaused(false)}
        onPause={() => setPaused(true)}
        onWaiting={() => setWaiting(true)}
        onPlaying={() => setWaiting(false)}
        onCanPlay={() => setWaiting(false)}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          if (!seekRef.current) setTime(t);
          if (t > 0) callbacks.current.onTime(t);
        }}
      />

      {(waiting || paused) && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-20 h-20 rounded-full bg-black/70 flex items-center justify-center text-white">
            {waiting ? <Loader2 size={40} className="animate-spin" /> : <Play size={40} fill="currentColor" />}
          </div>
        </div>
      )}

      {showBar && (
        <div className="absolute left-0 right-0 bottom-0 px-6 pt-4 pb-5 bg-black/70 text-white">
          <div className="py-2 cursor-pointer" onClick={onBarClick}>
            <div className="h-1.5 rounded-full bg-[#5a5a5a] overflow-hidden">
              <div className="h-full bg-primary" style={{ width: `${duration ? Math.min(100, (time / duration) * 100) : 0}%` }} />
            </div>
          </div>
          <div className="flex justify-between text-sm font-bold">
            <span>{clock(time)} / {clock(duration)}</span>
            <span className="text-text-muted font-medium">OK: phát / dừng. Trái / phải: tua {STEP} giây</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default TvVideo;
