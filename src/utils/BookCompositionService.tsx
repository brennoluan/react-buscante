import type {Book} from "../types/Book.ts";
import {getFavorites, isFavorite} from "../services/favoritesApi.ts";
import {getBookById} from "../services/googleBooksApi.ts";

interface ComposedBookData extends Book {
    isFavorite: boolean;
    isAvailable: boolean;
    lastUpdated: string;
}

interface BookCache {
    [bookId: string]: {
        data: ComposedBookData;
        timestamp: number;
    }
}

class BookCompositionService {
    private cache: BookCache = {};
    private readonly CACHE_DURATION = 5 * 60 * 1000;

    async getComposedBookData(bookId: string): Promise<ComposedBookData | null> {
        if (!this.isCacheValid(bookId)) {
            console.log(`[BookCompositionService] Invalid cache for book ${bookId}`);
            return this.cache[bookId]?.data || null;
        }

        try {
            const [book, favoriteStatus] = await Promise.all([
                getBookById(bookId),
                this.checkFavoriteStatus(bookId)
            ]);

            if (!book) {
                console.log(`[BookCompositionService] Book not found: ${bookId}`);
                return null;
            }

            const composedData = this.composedBookData(book, favoriteStatus);
            this.cache[bookId] = {data: composedData, timestamp: Date.now()};
            return composedData;
        } catch (error) {
            console.error(`[BookCompositionService] Error fetching book data for ${bookId}:`, error);
            return null;
        }
    }

    invalidBook(bookId: string): void {
        delete this.cache[bookId];
    }

    clearCache(): void {
        this.cache = {};
    }

    async preloadBooks(books: Book[]): Promise<void> {
        const bookIds = books.map(book => book.id).filter(id => !this.isCacheValid(id));
        if (bookIds.length === 0) return;

        try {
            const favorites = await getFavorites();
            const favoritesIds = new Set(favorites.map(book => book.id));
            books.forEach(book => {
                if (!this.isCacheValid(book.id)) {
                    const composedData = this.composedBookData(book, favoritesIds.has(book.id));
                    this.cache[book.id] = {data: composedData, timestamp: Date.now()};
                }
            })
        } catch (error) {
            console.warn('[BookCompositionService] Error preloading books:', error);
        }
    }

    updateFavoriteStatus(bookId: string, isFavoriteStatus: boolean): void {
        if (this.cache[bookId]) {
            this.cache[bookId].data.isFavorite = isFavoriteStatus;
            this.cache[bookId].data.timestamp = Date.now();
        }
    }

    private isCacheValid(bookId: string): boolean {
        const cached = this.cache[bookId];
        if (!cached) return false;

        const now = Date.now();
        return (now - cached.timestamp) < this.CACHE_DURATION;
    }

    private async checkFavoriteStatus(bookId: string): Promise<boolean> {
        try {
            return await isFavorite(bookId);
        } catch (error) {
            console.error('[BookCompositionService] Error checking favorite status:', error);
            return false;
        }
    }

    private composedBookData(book: Book, isFavoriteStatus: boolean): ComposedBookData {
        return {
            ...book,
            isFavorite: isFavoriteStatus,
            isAvailable: true,
            lastUpdated: new Date().toLocaleString()
        }
    }
}

export const bookCompositionService = new BookCompositionService();

export const getComposedBookData = (bookId: string) => bookCompositionService.getComposedBookData(bookId);

export const updateBookFavoriteStatus = (bookId: string, isFavoriteStatus: boolean) => bookCompositionService.updateFavoriteStatus(bookId, isFavoriteStatus);

export const preloadBooksData = (books: Book[]) => bookCompositionService.preloadBooks(books);

export const invalidateBookCache = (bookId: string) => bookCompositionService.invalidBook(bookId);

export type {ComposedBookData};