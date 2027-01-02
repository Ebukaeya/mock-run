import { useState } from "react";
import { ChevronDown, Download, HardDrive, MessageCircle, Smartphone, Unplug, Wifi } from "lucide-react";
import { downloads, screens } from "../homeConfig";
import { wa } from "../../site/siteConfig";
import tillPicture from "../assets/setups/setup-windows.webp";
import "./HomeInhouse.css";

const FACTS = [
  {
    title: "Your records stay with you",
    text: "Sales, stock and customers are saved on your PC, not on our servers.",
  },
  {
    title: "No internet needed to sell",
    text: "Tills and phones talk to the PC over your own Wi‑Fi. The internet is only for your licence and updates.",
  },
  {
    title: "Backed up every night",
    text: "A copy is saved on the PC, and on a USB drive, OneDrive or Google Drive folder if you choose one.",
  },
  {
    title: "Owner and staff apps included",
    text: "The same Sales Point, stock, staff and reports. Already on StoreLense? We can move your shop across.",
  },
];

/* StoreLense in-house: the edition that runs on the shop's own PC.
   Version, download link, steps and limits are in homeConfig.js (downloads.inhouse). */
export default function HomeInhouse() {
  const { inhouse } = downloads;
  const [open, setOpen] = useState("");
  const toggle = (name) => setOpen(open === name ? "" : name);

  const hasFile = Boolean(inhouse.url);
  const downloadHref = inhouse.url || wa("Hi StoreLense, please send me the installer for StoreLense in-house.");
  const helpHref = wa("Hi StoreLense, I need help with StoreLense in-house for my shop.");

  return (
    <section className='slw-ih' id='inhouse'>
      <div className='slw-wrap'>
        <div className='slw-ih__top'>
          <div>
            <span className='slw-eyebrow'>StoreLense in-house</span>
            <h2 className='slw-h2'>StoreLense on a PC inside your shop.</h2>
            <p className='slw-lead'>
              For shops that want to keep their records on their own computer, or can’t count on the internet. One PC runs StoreLense, and every till and phone
              in the shop connects to it.
            </p>
            <div className='slw-ih__actions'>
              <a className='slw-btn slw-btn--blue' href={downloadHref} target='_blank' rel='noopener noreferrer'>
                <Download size={18} /> {hasFile ? "Download for Windows" : "Ask for the installer"}
              </a>
              <a className='slw-btn slw-btn--wa' href={helpHref} target='_blank' rel='noopener noreferrer'>
                <MessageCircle size={18} /> Get help on WhatsApp
              </a>
            </div>
            <p className='slw-ih__meta'>
              Version {inhouse.version}
              {inhouse.fileSize ? `, ${inhouse.fileSize}` : ""}. You need a licence key from StoreLense to set it up.
            </p>
          </div>

          {/* The shop: one PC in the middle, everything else connected to it, internet outside */}
          <div
            className='slw-ih__map'
            role='img'
            aria-label='The shop PC runs StoreLense. The counter till and staff phones connect to it over the shop Wi-Fi. Records are backed up to a USB drive. The internet is outside the shop and is not needed to sell.'
          >
            <div className='slw-ih__net'>
              <Unplug size={17} /> Internet off? Keep selling
            </div>
            <div className='slw-ih__shop'>
              <span className='slw-ih__shopName'>Your shop</span>
              <div className='slw-ih__pc'>
                <div className='slw-ih__screen'>
                  <img src={screens.salesPoint} alt='' loading='lazy' />
                </div>
                <span className='slw-ih__neck' />
                <span className='slw-ih__foot' />
                <b>The shop’s PC</b>
              </div>
              <div className='slw-ih__wires' aria-hidden='true'>
                <i />
                <i />
                <i />
              </div>
              <ul className='slw-ih__nodes'>
                <li>
                  <span className='slw-ih__pic'>
                    <img src={tillPicture} alt='' loading='lazy' />
                  </span>
                  <b>Counter till</b>
                  <small>
                    <Wifi size={13} /> Shop Wi-Fi
                  </small>
                </li>
                <li>
                  <span className='slw-ih__pic'>
                    <Smartphone size={34} strokeWidth={1.6} />
                  </span>
                  <b>Staff phones</b>
                  <small>
                    <Wifi size={13} /> Shop Wi-Fi
                  </small>
                </li>
                <li>
                  <span className='slw-ih__pic'>
                    <HardDrive size={34} strokeWidth={1.6} />
                  </span>
                  <b>USB backup</b>
                  <small>Every night</small>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <dl className='slw-ih__facts'>
          {FACTS.map((f) => (
            <div key={f.title}>
              <dt>{f.title}</dt>
              <dd>{f.text}</dd>
            </div>
          ))}
        </dl>

        <div className='slw-ih__more'>
          <div className={`slw-ih__fold ${open === "steps" ? "is-open" : ""}`}>
            <button type='button' onClick={() => toggle("steps")} aria-expanded={open === "steps"} aria-controls='slw-ih-steps'>
              How to install, and the PC you need <ChevronDown size={20} />
            </button>
            <div className='slw-ih__body' id='slw-ih-steps'>
              <div>
                <ol>
                  {inhouse.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
                <p>
                  <b>The PC:</b> {inhouse.requirements}
                </p>
              </div>
            </div>
          </div>
          <div className={`slw-ih__fold ${open === "limits" ? "is-open" : ""}`}>
            <button type='button' onClick={() => toggle("limits")} aria-expanded={open === "limits"} aria-controls='slw-ih-limits'>
              What needs StoreLense online instead <ChevronDown size={20} />
            </button>
            <div className='slw-ih__body' id='slw-ih-limits'>
              <div>
                <ul>
                  {inhouse.notIncluded.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
