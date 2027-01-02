import POSScanningFeature from "../../component/scanningAnimation/ScanningAnimation.jsx";
import "./HomeScan.css";

/* The scan → receipt animation, restyled to match */
export default function HomeScan() {
  return (
    <div className='slw-legacy slw-scan' id='scanning'>
      <POSScanningFeature />
    </div>
  );
}
