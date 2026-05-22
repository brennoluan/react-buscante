import {
    type ComposedBookData,
    getComposedBookData,
    invalidateBookCache,
    updateBookFavoriteStatus
} from "../utils/BookCompositionService.tsx";
import {useCallback, useEffect, useState} from "react";
import {addToFavorites, removeFromFavorites} from "../services/favoritesApi.ts";

interface UseBookDataReturn {
    book: ComposedBookData | null;
    isLoading: boolean;
    error: string | null;
    refreshBook: () => Promise<void>;
    toggleFavorite: () => Promise<void>;
}

export const useBookData = (bookId: string | undefined): UseBookDataReturn => {
    const [book, setBook] = useState<ComposedBookData | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    const fetchBook = useCallback(async () => {
        if (!bookId) return;
        setIsLoading(true);
        setError(null);

        try {
            const composedBook = await getComposedBookData(bookid);
            if (composedBook) {
                setBook(composedBook);
            } else {
                setError('Book not found');
                setBook(null);
            }
        } catch (error) {
            console.error('[useBookData] Error fetching book:', error);
            setError('Failed to fetch book data');
            setBook(null);
        } finally {
            setIsLoading(false);
        }
    }, [bookId]);

    const refreshBook = useCallback(async () => {
        if (bookId) {
            invalidateBookCache(bookId);
            await fetchBook();
        }
    }, [bookId, fetchBook]);

    const toggleFavorite = useCallback(async () => {
        if (!book) return;
        try {
            const newFavoriteStatus = !book.isFavorite;
            setBook({...book, isFavorite: newFavoriteStatus});
            updateBookFavoriteStatus(book.id, newFavoriteStatus);
            if (newFavoriteStatus) {
                await addToFavorites(book);
            } else {
                await removeFromFavorites(book.id);
            }
        } catch (error) {
            console.error(`[useBookData] Error toggling favorite status: ${error instanceof Error ? error.message : 'Unknown error'}`)
            setBook(prev => prev ? {...prev, isFavorite: !prev.isFavorite} : null);
            updateBookFavoriteStatus(book.id, !book.isFavorite);
            setError(
                `Failed to toggle favorite status: ${error instanceof Error ? error.message : 'Unknown error'}`
            )
            setTimeout(() => {
                setError(null);
            }, 3000);
        }
    }, [book])

    useEffect(() => {
        fetchBook();
    }, [fetchBook]);

    return {
        book,
        isLoading,
        error,
        refreshBook,
        toggleFavorite
    }
};