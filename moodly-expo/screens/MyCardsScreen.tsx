import React, { useState, useEffect } from 'react';
import {
    SafeAreaView,
    StyleSheet,
    Text,
    View,
    TouchableOpacity,
    FlatList,
    TextInput,
    Modal,
    ActivityIndicator,
    Alert,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../app/ThemeContext';
import { getMyCards, createCard, deleteCard, Card, CardCreate } from '../app/api';
import { useToast } from '../app/components/Toast';

const CATEGORIES = ['salud', 'bienestar', 'trabajo', 'relaciones', 'desarrollo'];

interface MyCardsScreenProps {
    onClose: () => void;
}

export default function MyCardsScreen({ onClose }: MyCardsScreenProps) {
    const [cards, setCards] = useState<Card[]>([]);
    const [loading, setLoading] = useState(true);
    const [showAddModal, setShowAddModal] = useState(false);
    const [newCardText, setNewCardText] = useState('');
    const [newCardTag, setNewCardTag] = useState('bienestar');
    const [newCardIsNegative, setNewCardIsNegative] = useState(false);
    const [saving, setSaving] = useState(false);

    const { theme, isDark } = useTheme();
    const toast = useToast();

    useEffect(() => {
        loadCards();
    }, []);

    async function loadCards() {
        setLoading(true);
        try {
            const myCards = await getMyCards();
            setCards(myCards);
        } catch (e) {
            console.warn('Failed to load cards', e);
            toast.show('Error al cargar tarjetas');
        } finally {
            setLoading(false);
        }
    }

    async function handleCreateCard() {
        if (!newCardText.trim()) {
            toast.show('Escribe el texto de la tarjeta');
            return;
        }

        setSaving(true);
        try {
            const newCard: CardCreate = {
                text: newCardText.trim(),
                tag: newCardTag,
                is_negative: newCardIsNegative,
            };
            const created = await createCard(newCard);
            setCards(prev => [created, ...prev]);
            setShowAddModal(false);
            setNewCardText('');
            setNewCardTag('bienestar');
            setNewCardIsNegative(false);
            toast.show('Tarjeta creada');
        } catch (e) {
            console.warn('Failed to create card', e);
            toast.show('Error al crear tarjeta');
        } finally {
            setSaving(false);
        }
    }

    async function handleDeleteCard(cardId: number) {
        Alert.alert(
            'Eliminar tarjeta',
            '¿Seguro que quieres eliminar esta tarjeta?',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Eliminar',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await deleteCard(cardId);
                            setCards(prev => prev.filter(c => c.id !== cardId));
                            toast.show('Tarjeta eliminada');
                        } catch (e) {
                            console.warn('Failed to delete card', e);
                            toast.show('Error al eliminar');
                        }
                    },
                },
            ]
        );
    }

    function renderCard({ item }: { item: Card }) {
        return (
            <View style={[styles.cardItem, { backgroundColor: theme.cardBackground }]}>
                <View style={styles.cardContent}>
                    <Text style={[styles.cardText, { color: theme.text }]}>{item.text}</Text>
                    <View style={styles.cardMeta}>
                        <View style={[styles.tagBadge, { backgroundColor: isDark ? '#374151' : '#E5E7EB' }]}>
                            <Text style={[styles.tagText, { color: theme.textSecondary }]}>{item.tag}</Text>
                        </View>
                        {item.is_negative && (
                            <View style={[styles.negativeBadge]}>
                                <Text style={styles.negativeBadgeText}>Inversa</Text>
                            </View>
                        )}
                    </View>
                </View>
                <TouchableOpacity onPress={() => handleDeleteCard(item.id)} style={styles.deleteButton}>
                    <Feather name="trash-2" size={20} color="#EF4444" />
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: theme.cardBackground, borderBottomColor: theme.border }]}>
                <TouchableOpacity onPress={onClose} style={styles.backButton}>
                    <Feather name="arrow-left" size={24} color={theme.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: theme.text }]}>Mis Tarjetas</Text>
                <TouchableOpacity onPress={() => setShowAddModal(true)} style={styles.addButton}>
                    <Feather name="plus" size={24} color="#4F46E5" />
                </TouchableOpacity>
            </View>

            {/* Content */}
            {loading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#4F46E5" />
                </View>
            ) : cards.length === 0 ? (
                <View style={styles.emptyContainer}>
                    <Feather name="inbox" size={64} color={theme.textSecondary} />
                    <Text style={[styles.emptyText, { color: theme.text }]}>No tienes tarjetas personalizadas</Text>
                    <Text style={[styles.emptySubtext, { color: theme.textSecondary }]}>
                        Toca el + para crear tu primera tarjeta
                    </Text>
                </View>
            ) : (
                <FlatList
                    data={cards}
                    renderItem={renderCard}
                    keyExtractor={item => item.id.toString()}
                    contentContainerStyle={styles.list}
                />
            )}

            {/* Add Modal */}
            <Modal visible={showAddModal} animationType="slide" transparent>
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: theme.cardBackground }]}>
                        <View style={styles.modalHeader}>
                            <Text style={[styles.modalTitle, { color: theme.text }]}>Nueva Tarjeta</Text>
                            <TouchableOpacity onPress={() => setShowAddModal(false)}>
                                <Feather name="x" size={24} color={theme.text} />
                            </TouchableOpacity>
                        </View>

                        <Text style={[styles.label, { color: theme.textSecondary }]}>Pregunta</Text>
                        <TextInput
                            style={[styles.textInput, { backgroundColor: theme.background, color: theme.text, borderColor: theme.border }]}
                            placeholder="Ej: Me sentí motivado hoy"
                            placeholderTextColor={theme.textSecondary}
                            value={newCardText}
                            onChangeText={setNewCardText}
                            multiline
                        />

                        <Text style={[styles.label, { color: theme.textSecondary }]}>Categoría</Text>
                        <View style={styles.categoryRow}>
                            {CATEGORIES.map(cat => (
                                <TouchableOpacity
                                    key={cat}
                                    style={[
                                        styles.categoryChip,
                                        { borderColor: newCardTag === cat ? '#4F46E5' : theme.border },
                                        newCardTag === cat && { backgroundColor: '#4F46E510' },
                                    ]}
                                    onPress={() => setNewCardTag(cat)}
                                >
                                    <Text style={[
                                        styles.categoryChipText,
                                        { color: newCardTag === cat ? '#4F46E5' : theme.textSecondary },
                                    ]}>
                                        {cat}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <TouchableOpacity
                            style={styles.negativeToggle}
                            onPress={() => setNewCardIsNegative(!newCardIsNegative)}
                        >
                            <View style={[
                                styles.checkbox,
                                { borderColor: theme.border },
                                newCardIsNegative && { backgroundColor: '#EF4444', borderColor: '#EF4444' },
                            ]}>
                                {newCardIsNegative && <Feather name="check" size={14} color="#fff" />}
                            </View>
                            <View style={styles.negativeToggleText}>
                                <Text style={[styles.negativeLabel, { color: theme.text }]}>Pregunta inversa</Text>
                                <Text style={[styles.negativeHint, { color: theme.textSecondary }]}>
                                    Responder "No" es positivo (ej: "Me sentí estresado")
                                </Text>
                            </View>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[styles.createButton, saving && styles.createButtonDisabled]}
                            onPress={handleCreateCard}
                            disabled={saving}
                        >
                            {saving ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <Text style={styles.createButtonText}>Crear Tarjeta</Text>
                            )}
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 14,
        borderBottomWidth: 1,
    },
    backButton: {
        padding: 4,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '600',
    },
    addButton: {
        padding: 4,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 40,
    },
    emptyText: {
        fontSize: 18,
        fontWeight: '600',
        marginTop: 16,
    },
    emptySubtext: {
        fontSize: 14,
        textAlign: 'center',
        marginTop: 8,
    },
    list: {
        padding: 16,
        gap: 12,
    },
    cardItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderRadius: 12,
        marginBottom: 12,
    },
    cardContent: {
        flex: 1,
    },
    cardText: {
        fontSize: 16,
        fontWeight: '500',
        marginBottom: 8,
    },
    cardMeta: {
        flexDirection: 'row',
        gap: 8,
    },
    tagBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
    },
    tagText: {
        fontSize: 12,
        fontWeight: '500',
    },
    negativeBadge: {
        backgroundColor: '#FEE2E2',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
    },
    negativeBadgeText: {
        fontSize: 12,
        fontWeight: '500',
        color: '#EF4444',
    },
    deleteButton: {
        padding: 8,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 24,
        paddingBottom: 40,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 24,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: '700',
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 8,
    },
    textInput: {
        borderWidth: 1,
        borderRadius: 10,
        padding: 12,
        fontSize: 16,
        minHeight: 80,
        textAlignVertical: 'top',
        marginBottom: 20,
    },
    categoryRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 20,
    },
    categoryChip: {
        borderWidth: 1,
        borderRadius: 16,
        paddingHorizontal: 12,
        paddingVertical: 6,
    },
    categoryChipText: {
        fontSize: 13,
        fontWeight: '500',
    },
    negativeToggle: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        marginBottom: 24,
    },
    checkbox: {
        width: 22,
        height: 22,
        borderWidth: 2,
        borderRadius: 6,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 2,
    },
    negativeToggleText: {
        flex: 1,
    },
    negativeLabel: {
        fontSize: 15,
        fontWeight: '600',
    },
    negativeHint: {
        fontSize: 13,
        marginTop: 2,
    },
    createButton: {
        backgroundColor: '#4F46E5',
        paddingVertical: 16,
        borderRadius: 12,
        alignItems: 'center',
    },
    createButtonDisabled: {
        opacity: 0.7,
    },
    createButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
});
