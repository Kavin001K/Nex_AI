/**
 * Payment Service
 * Handles Razorpay integration for event registrations
 * 
 * Setup Required:
 * 1. Add Razorpay API keys to environment/config
 * 2. Install: npm install react-native-razorpay
 * 3. For iOS: pod install
 */

import { supabase } from './supabase';
import { Platform, Alert } from 'react-native';

// Types
export interface PaymentOrder {
    id: string;
    order_type: string;
    amount: number;
    currency: string;
    status: string;
    description?: string;
    razorpay_order_id?: string;
    created_at: string;
    paid_at?: string;
}

export interface RazorpayOptions {
    description: string;
    image?: string;
    currency: string;
    key: string;
    amount: number; // in paise (multiply by 100)
    name: string;
    order_id?: string;
    prefill?: {
        email?: string;
        contact?: string;
        name?: string;
    };
    theme?: {
        color?: string;
    };
}

export interface PaymentResult {
    success: boolean;
    message?: string;
    error?: string;
    payment_id?: string;
    order_id?: string;
}

// Configuration - Replace with your keys
const RAZORPAY_CONFIG = {
    // These will be replaced with actual keys from environment
    key_id: process.env.RAZORPAY_KEY_ID || 'RAZORPAY_KEY_ID_PLACEHOLDER',
    key_secret: process.env.RAZORPAY_KEY_SECRET || 'RAZORPAY_KEY_SECRET_PLACEHOLDER',

    // App branding
    app_name: 'Nex AI',
    app_logo: 'https://your-logo-url.com/logo.png',
    theme_color: '#6366f1',
};

class PaymentService {
    private razorpayKey: string = RAZORPAY_CONFIG.key_id;
    private isConfigured: boolean = false;

    constructor() {
        this.checkConfiguration();
    }

    /**
     * Check if Razorpay is properly configured
     */
    checkConfiguration(): boolean {
        this.isConfigured = !this.razorpayKey.includes('PLACEHOLDER');
        return this.isConfigured;
    }

    /**
     * Set Razorpay key (call this on app init)
     */
    setConfig(keyId: string): void {
        this.razorpayKey = keyId;
        this.isConfigured = true;
    }

    /**
     * Create a payment order for event registration
     */
    async createEventPaymentOrder(eventId: string): Promise<{
        success: boolean;
        order?: PaymentOrder;
        error?: string;
    }> {
        try {
            const { data, error } = await supabase.rpc('create_event_payment_order', {
                p_event_id: eventId,
            });

            if (error) throw error;

            if (data?.success) {
                return {
                    success: true,
                    order: {
                        id: data.order_id,
                        order_type: 'event_registration',
                        amount: data.amount,
                        currency: data.currency,
                        status: 'created',
                        description: data.description,
                        created_at: new Date().toISOString(),
                    },
                };
            }

            return { success: false, error: data?.error || 'Failed to create order' };
        } catch (error: any) {
            console.error('Error creating payment order:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Open Razorpay payment modal
     * Note: Requires react-native-razorpay to be installed
     */
    async openPayment(
        order: PaymentOrder,
        userInfo?: { email?: string; phone?: string; name?: string }
    ): Promise<PaymentResult> {
        if (!this.isConfigured) {
            return {
                success: false,
                error: 'Payment not configured. Please contact support.',
            };
        }

        try {
            // Dynamic import to handle case when razorpay not installed
            let RazorpayCheckout;
            try {
                RazorpayCheckout = require('react-native-razorpay').default;
            } catch {
                // Fallback for development/testing
                console.log('Razorpay not installed, using mock payment');
                return this.mockPayment(order);
            }

            const options: RazorpayOptions = {
                description: order.description || 'Payment for Order',
                image: RAZORPAY_CONFIG.app_logo,
                currency: order.currency || 'INR',
                key: this.razorpayKey,
                amount: order.amount * 100, // Convert to paise
                name: RAZORPAY_CONFIG.app_name,
                order_id: order.razorpay_order_id,
                prefill: {
                    email: userInfo?.email || '',
                    contact: userInfo?.phone || '',
                    name: userInfo?.name || '',
                },
                theme: {
                    color: RAZORPAY_CONFIG.theme_color,
                },
            };

            const paymentData = await RazorpayCheckout.open(options);

            // Verify payment with our backend
            const verifyResult = await this.verifyPayment(
                order.id,
                paymentData.razorpay_payment_id,
                paymentData.razorpay_signature
            );

            return verifyResult;
        } catch (error: any) {
            console.error('Payment error:', error);

            // Handle user cancellation
            if (error.code === 'PAYMENT_CANCELLED') {
                return { success: false, error: 'Payment cancelled' };
            }

            return { success: false, error: error.message || 'Payment failed' };
        }
    }

    /**
     * Verify payment with backend
     */
    async verifyPayment(
        orderId: string,
        paymentId: string,
        signature: string
    ): Promise<PaymentResult> {
        try {
            const { data, error } = await supabase.rpc('verify_payment', {
                p_order_id: orderId,
                p_razorpay_payment_id: paymentId,
                p_razorpay_signature: signature,
            });

            if (error) throw error;

            if (data?.success) {
                return {
                    success: true,
                    message: data.message,
                    payment_id: paymentId,
                    order_id: orderId,
                };
            }

            return { success: false, error: data?.error || 'Verification failed' };
        } catch (error: any) {
            console.error('Payment verification error:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Mock payment for development/testing
     */
    async mockPayment(order: PaymentOrder): Promise<PaymentResult> {
        return new Promise((resolve) => {
            Alert.alert(
                '💳 Mock Payment',
                `Amount: ${order.currency} ${order.amount}\n\nThis is a test payment. In production, Razorpay will be used.`,
                [
                    {
                        text: 'Cancel',
                        style: 'cancel',
                        onPress: () => resolve({ success: false, error: 'Payment cancelled' }),
                    },
                    {
                        text: 'Pay Now',
                        onPress: async () => {
                            // Simulate payment processing
                            const mockPaymentId = 'mock_pay_' + Date.now();
                            const result = await this.verifyPayment(
                                order.id,
                                mockPaymentId,
                                'mock_signature'
                            );
                            resolve(result);
                        },
                    },
                ]
            );
        });
    }

    /**
     * Get payment history
     */
    async getPaymentHistory(): Promise<PaymentOrder[]> {
        try {
            const { data, error } = await supabase.rpc('get_payment_history');

            if (error) throw error;

            return data?.orders || [];
        } catch (error) {
            console.error('Error fetching payment history:', error);
            return [];
        }
    }

    /**
     * Complete event registration with payment
     */
    async payAndRegisterForEvent(
        eventId: string,
        userInfo?: { email?: string; phone?: string; name?: string }
    ): Promise<PaymentResult> {
        // Step 1: Create order
        const orderResult = await this.createEventPaymentOrder(eventId);

        if (!orderResult.success || !orderResult.order) {
            return { success: false, error: orderResult.error };
        }

        // Step 2: Process payment
        const paymentResult = await this.openPayment(orderResult.order, userInfo);

        return paymentResult;
    }
}

// Export singleton
export const paymentService = new PaymentService();
export default paymentService;
