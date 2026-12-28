import React from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, Flame } from 'lucide-react';
import LazyImage from '../../../components/LazyImage';
import { useCart } from '../context/CartContext';
import { useCountryPricing } from '../../../contexts/CountryPricingContext';

const ProductCard = ({ product }) => {
    const { addToCart } = useCart();
    const { countryInfo, getPriceForCountry, formatPrice } = useCountryPricing();

    const activeVariant = React.useMemo(() => {
        if (!product || !Array.isArray(product.colorVariants) || product.colorVariants.length === 0) {
            return null;
        }
        const userCode = countryInfo?.countryCode?.toUpperCase();
        if (userCode) {
            const overrideVariant = product.colorVariants.find(v =>
                Array.isArray(v.countryPricing) &&
                v.countryPricing.some(cp => cp.countryCode?.toUpperCase() === userCode)
            );
            if (overrideVariant) return overrideVariant;
        }
        return product.colorVariants[0];
    }, [product, countryInfo]);

    const pricing = getPriceForCountry(product, activeVariant, 1);

    const cardImage = activeVariant?.images && activeVariant.images.length > 0
        ? activeVariant.images[0]
        : (product.images && product.images.length > 0 ? product.images[0] : (product.image || "https://via.placeholder.com/300"));

    const isOutOfStock = activeVariant
        ? (activeVariant.countInStock === 0)
        : (product.countInStock === 0);

    const savingsPercent = pricing.mrp > pricing.price
        ? Math.round(((pricing.mrp - pricing.price) / pricing.mrp) * 100)
        : 0;

    return (
        <div className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all border border-slate-100 group flex flex-col h-full">
            <Link to={`/product/${product._id}`} className="block relative aspect-square overflow-hidden bg-slate-50">
                <LazyImage
                    src={cardImage}
                    alt={product.name}
                    className="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute top-3 left-3 flex flex-col gap-2">
                    {isOutOfStock ? (
                        <span className="bg-slate-500 text-white text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-widest">Out of stock</span>
                    ) : (
                        <span className="bg-emerald-500 text-white text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-widest">In Stock</span>
                    )}
                </div>
                {pricing.deal && !isOutOfStock ? (
                    <div className="absolute top-0 right-0 flex items-center gap-1 bg-gradient-to-r from-rose-600 to-primary-600 text-[10px] text-white font-black px-2 py-1 rounded-bl-lg shadow-md uppercase tracking-wider">
                        <Flame size={11} /><span className="hidden md:inline">Deal</span> -{pricing.deal.percent}%
                    </div>
                ) : savingsPercent > 0 && !isOutOfStock && (
                    <div className="absolute top-0 right-0 bg-red-600 text-[10px] text-white font-black px-2 py-1 rounded-bl-lg shadow-md">
                        Save {savingsPercent}%
                    </div>
                )}
            </Link>

            <div className="p-3 md:p-4 flex-1 flex flex-col">
                <Link to={`/product/${product._id}`} className="font-bold text-slate-900 text-[11px] md:text-sm leading-snug mb-2 hover:text-primary-600 transition-colors block line-clamp-3 overflow-hidden" style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical' }} title={product.name}>
                    {product.name}
                    {activeVariant?.colorName && (
                        <span className="text-slate-400 font-normal text-xs ml-1">({activeVariant.colorName})</span>
                    )}
                </Link>

                <div className="mt-auto">
                    <div className="flex flex-col mb-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm md:text-lg font-black text-slate-900 tracking-tighter">
                                {pricing.currencySymbol}{formatPrice(pricing.price)}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            {pricing.mrp > pricing.price && (
                                <span className="text-[9px] md:text-[11px] text-slate-400 line-through">{pricing.currencySymbol}{formatPrice(pricing.mrp)}</span>
                            )}
                            {pricing.mrp > pricing.price && (
                                <span className="text-[9px] font-black text-emerald-600 uppercase tracking-widest leading-none">Save {pricing.currencySymbol}{formatPrice(pricing.mrp - pricing.price)}</span>
                            )}
                        </div>
                        {pricing.wholesalePrice > 0 && pricing.wholesaleMinQty > 0 && (
                            <span className="mt-1 text-[9px] font-bold text-primary-700 bg-primary-50 px-1.5 py-0.5 rounded w-fit">
                                Bulk {pricing.wholesaleMinQty}+: {pricing.currencySymbol}{formatPrice(pricing.wholesalePrice)}/pc
                            </span>
                        )}
                        {pricing.deal && (
                            <Link
                                to={`/offers/${pricing.deal.slug}`}
                                className="mt-1 text-[9px] md:text-[10px] font-black text-rose-600 uppercase tracking-wider truncate hover:underline">
                                {pricing.deal.title}
                            </Link>
                        )}
                        {pricing.currencyCode !== "INR" && (
                            <span className="text-[9px] text-slate-400 mt-0.5">
                                {pricing.countryName} ({pricing.currencyCode})
                            </span>
                        )}
                    </div>

                    <button
                        onClick={(e) => {
                            e.preventDefault();
                            if (!isOutOfStock) addToCart(product, 1, activeVariant?.colorName || "");
                        }}
                        disabled={isOutOfStock}
                        className={`w-full py-2 md:py-2.5 rounded-lg md:rounded-xl transition-all flex items-center justify-center gap-2 text-[9px] md:text-[10px] font-black uppercase tracking-widest shadow-sm ${isOutOfStock ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none' : 'bg-primary-500 text-white hover:bg-primary-600 shadow-primary-500/10'}`}
                    >
                        <ShoppingCart size={14} /> {isOutOfStock ? 'Out of stock' : 'Add to Cart'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ProductCard;
