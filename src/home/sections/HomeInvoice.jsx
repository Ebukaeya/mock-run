import { Link } from "react-router-dom";
import { links } from "../../site/siteConfig";
import bookPicture from "../assets/invoice/book-order.jpg";
import invoicePicture from "../assets/invoice/invoice.jpg";
import orderPicture from "../assets/invoice/customer-order.jpg";
import "./HomeInvoice.css";

/* Invoices: book an order, send the invoice, the customer opens it. The pictures are real StoreLense screens. */
export default function HomeInvoice() {
  return (
    <section className='slw-inv' id='invoice'>
      <div className='slw-wrap'>
        <div className='slw-inv__head'>
          <h2 className='slw-inv__title'>Generate an invoice. Send it on WhatsApp.</h2>
          <div className='slw-inv__intro'>
            <p>Turn the cart into an invoice with your shop’s name and bank account on it. Your customer gets it before they pay.</p>
            <Link className='slw-btn slw-btn--blue' to={links.signUp}>
              Create your first invoice
            </Link>
          </div>
        </div>

        <ol className='slw-inv__stage'>
          <li>
            <div className='slw-inv__text'>
              <span aria-hidden='true'>1</span>
              <div>
                <h3>Book the order</h3>
                <p>Add the items, the discount and VAT. StoreLense works out the total.</p>
              </div>
            </div>
            <div className='slw-inv__pic slw-inv__pic--book'>
              <img
                src={bookPicture}
                width='1360'
                height='981'
                loading='lazy'
                alt='Booking an order in StoreLense: four items, a discount, VAT, the customer and the bank account to pay into'
              />
            </div>
          </li>
          <li>
            <div className='slw-inv__text'>
              <span aria-hidden='true'>2</span>
              <div>
                <h3>Check and send the invoice</h3>
                <p>Send it on WhatsApp or by email. Print it or save it as a PDF too.</p>
              </div>
            </div>
            <div className='slw-inv__pic slw-inv__pic--invoice'>
              <img
                src={invoicePicture}
                width='1240'
                height='1473'
                loading='lazy'
                alt='The invoice: Kaosi Stores, billed to Grace Okafor, four items, total due ₦284,875, with the bank details'
              />
            </div>
          </li>
          <li>
            <div className='slw-inv__text'>
              <span aria-hidden='true'>3</span>
              <div>
                <h3>Your customer opens the link</h3>
                <p>They see the order, ask for another price if they want, and pay by transfer.</p>
              </div>
            </div>
            <div className='slw-inv__pic slw-inv__pic--phone'>
              <img src={orderPicture} width='620' height='1272' loading='lazy' alt='The order page on the customer’s phone' />
            </div>
          </li>
        </ol>
      </div>
    </section>
  );
}
