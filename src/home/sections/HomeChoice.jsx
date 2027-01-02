import { Link } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { pricing, screens } from "../homeConfig";
import { links, wa } from "../../site/siteConfig";
import dashboardPhone from "../assets/screens/dashboard-phone.jpg";
import "./HomeChoice.css";

/* The cheapest paid plan, so this price always matches the pricing section */
const paid = pricing.plans.map((p) => p.monthly).filter((n) => Number(n) > 0);
const fromPrice = paid.length ? `${pricing.currency}${Math.min(...paid).toLocaleString("en-NG")}` : "";

/* Online or in-house: one question, two answers */
export default function HomeChoice() {
  return (
    <section className='slw-ch' id='online-or-inhouse'>
      <div className='slw-wrap'>
        <h2 className='slw-ch__question'>Who keeps your shop’s records?</h2>

        <div className='slw-ch__grid'>
          {/* StoreLense online */}
          <div className='slw-ch__top'>
            <h3>
              <span className='slw-ch__answer slw-ch__answer--we'>We do.</span>
              <span className='slw-ch__name'>StoreLense online</span>
            </h3>
            <p>Your sales and stock are saved on our servers, so you can open them anywhere.</p>
          </div>
          <div className='slw-ch__scene slw-ch__scene--online'>
            <div className='slw-ch__phone'>
              <div>
                <img src={dashboardPhone} width='560' height='761' loading='lazy' alt='The StoreLense dashboard on a phone, showing what the shop kept in December' />
              </div>
            </div>
          </div>
          <div className='slw-ch__low'>
            <h4>Choose online if</h4>
            <ul>
              <li>You want to see your sales from home</li>
              <li>You sell online or take Paystack payments</li>
              <li>You want us to look after the backups</li>
            </ul>
            <p>If the internet goes off, you keep selling. Sales sync when it’s back.</p>
            <div className='slw-ch__act'>
              <Link className='slw-btn slw-btn--blue' to={links.signUp}>
                Start free
              </Link>
              {fromPrice && <span>Paid plans from {fromPrice} a month</span>}
            </div>
          </div>

          {/* StoreLense in-house */}
          <div className='slw-ch__top slw-ch__top--in'>
            <h3>
              <span className='slw-ch__answer'>You do.</span>
              <span className='slw-ch__name'>StoreLense in-house</span>
            </h3>
            <p>Everything is saved on a PC in your shop. You don’t need the internet to sell.</p>
          </div>
          <div className='slw-ch__scene slw-ch__scene--in'>
            <div className='slw-ch__pc'>
              <div className='slw-ch__screen'>
                <img src={screens.salesPoint} width='1600' height='900' loading='lazy' alt='The Sales Point on the shop’s PC' />
              </div>
              <i />
              <i />
            </div>
          </div>
          <div className='slw-ch__low slw-ch__low--in'>
            <h4>Choose in-house if</h4>
            <ul>
              <li>Your internet is often off</li>
              <li>Your records must stay in the shop</li>
              <li>You can keep a Windows 11 PC running there</li>
            </ul>
            <p>It works only inside the shop, without the online store, Paystack, email receipts or AI.</p>
            <div className='slw-ch__act'>
              <a
                className='slw-btn slw-btn--wa'
                href={wa("Hi StoreLense, I'd like to know the price of StoreLense in-house for my shop.")}
                target='_blank'
                rel='noopener noreferrer'
              >
                <MessageCircle size={18} /> Ask on WhatsApp
              </a>
              <span>A licence, priced for your shop</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
