export default function DeclarationCopy({ booking }) {
  const contents = booking.contents || booking.description || "________________";
  return <section className="mx-auto max-w-[190mm] bg-white p-6 text-black">
    <h2 className="mb-6 border-b pb-4 text-center text-2xl font-bold">Shipment declaration</h2>
    <dl className="grid grid-cols-[8rem_1fr] gap-3 text-sm">
      <dt>Airwaybill</dt><dd className="font-semibold">{booking.awbNumber}</dd>
      <dt>Consignor</dt><dd>{booking.sender?.name} · {booking.sender?.address}</dd>
      <dt>Consignee</dt><dd>{booking.receiver?.name} · {booking.receiver?.address}</dd>
      <dt>Contents</dt><dd>{contents}</dd>
      <dt>Declared value</dt><dd>{new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(booking.declaredValue || 0)}</dd>
      <dt>Pieces / weight</dt><dd>{booking.pieces} / {booking.weightGrams} g</dd>
    </dl>
    <p className="mt-10 text-sm">I declare that the shipment contents and declared value stated above are accurate and that this shipment contains no articles prohibited by the courier.</p>
    <div className="mt-16 flex justify-between gap-4 text-sm"><span>Date __________________</span><span>Consignor signature __________________</span></div>
  </section>;
}
