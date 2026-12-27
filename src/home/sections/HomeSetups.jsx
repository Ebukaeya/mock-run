import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Play } from "lucide-react";
import { setupsVideo } from "../homeConfig";
import { contact, links } from "../../site/siteConfig";
import "./HomeSetups.css";

/* Turns a YouTube link (watch, youtu.be, shorts or embed) into its video id */
const youtubeId = (url) => (url || "").match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/)?.[1] || null;

/* 95 -> "1:35" */
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/* "Meet the setups" video. Tapping a device plays the video from that device. */
export default function HomeSetups() {
  const { youtube, poster, length, chapters } = setupsVideo;
  const id = youtubeId(youtube);
  const [start, setStart] = useState(null); // null = not playing yet
  const [plays, setPlays] = useState(0); // so tapping the same device again replays it

  const playFrom = (at) => {
    setStart(at);
    setPlays((n) => n + 1);
  };

  return (
    <section className='slw-setups' id='setups'>
      <div className='slw-wrap'>
        <div className='slw-setups__head'>
          <div>
            <span className='slw-eyebrow'>Watch</span>
            <h2 className='slw-h2'>Meet the setups.</h2>
            <p className='slw-lead'>See each StoreLense device and what comes with it. Pick one to jump straight to it.</p>
          </div>
          <div className='slw-setups__actions'>
            <a className='slw-btn slw-btn--white' href={contact.whatsappDemo} target='_blank' rel='noopener noreferrer'>
              Book a free demo
            </a>
            <Link to={links.posSetup} className='slw-btn slw-btn--ghost'>
              See prices <ArrowRight size={18} />
            </Link>
          </div>
        </div>

        <div className='slw-setups__grid'>
          <div className='slw-setups__player'>
            {id && start !== null ? (
              <iframe
                key={plays}
                src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1&start=${start}`}
                title='StoreLense setups video'
                allow='autoplay; encrypted-media; picture-in-picture; fullscreen'
                allowFullScreen
              />
            ) : (
              <button type='button' className='slw-setups__poster' onClick={() => playFrom(0)} disabled={!id} aria-label='Play the StoreLense setups video'>
                <img src={poster} alt='' loading='lazy' />
                {id && (
                  <span className='slw-setups__play'>
                    <Play size={30} fill='currentColor' />
                  </span>
                )}
                <span className='slw-setups__badge'>{id ? length : "Video coming soon"}</span>
              </button>
            )}
          </div>

          <ul className='slw-setups__list'>
            {chapters.map((c) => (
              <li key={c.name}>
                <button type='button' className={start === c.at ? "is-on" : ""} aria-pressed={start === c.at} onClick={() => playFrom(c.at)} disabled={!id}>
                  <span className='slw-setups__thumb'>
                    <img src={c.img} alt='' loading='lazy' />
                  </span>
                  <span className='slw-setups__name'>
                    <b>{c.name}</b>
                    <small>{c.text}</small>
                  </span>
                  <span className='slw-setups__time'>{clock(c.at)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
