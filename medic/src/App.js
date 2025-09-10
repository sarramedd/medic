import React, { useEffect, useState, useCallback, useRef, useContext, createContext } from 'react';
import { BrowserRouter as Router, Route, Routes, Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  Drawer, List, ListItem, ListItemIcon, ListItemText, Box, Typography, AppBar, Toolbar,
  FormControl, InputLabel, Select, MenuItem, Table, TableBody, TableCell, TableRow, TableHead,
  Button, CircularProgress, Autocomplete, TextField, Dialog, DialogTitle,
  DialogContent, DialogActions, Grid, Paper, Chip, Tabs, Tab, Switch, CssBaseline,
  createTheme, ThemeProvider, Slider
} from '@mui/material';
import { Description, Medication, Category, LocalPharmacy } from '@mui/icons-material';
import ReactPaginate from 'react-paginate';
import './App.css';

// Contexte pour gérer le thème
const ThemeContext = createContext();

function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  const { themeMode } = useContext(ThemeContext);

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const response = await axios.post('http://localhost:5000/api/login', { username, password });
      console.log('✅ Connexion réussie:', response.data);
      navigate('/');
    } catch (err) {
      console.error('❌ Erreur de connexion:', err.message);
      setError('Échec de la connexion. Vérifiez vos identifiants.');
    }
  };

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', bgcolor: 'background.default' }}>
      <Paper elevation={3} sx={{ p: 4, width: 300, borderRadius: '8px', bgcolor: 'background.paper' }}>
        <Typography variant="h5" gutterBottom sx={{ color: 'primary.main', textAlign: 'center' }}>
          Connexion
        </Typography>
        {error && <Typography color="error" sx={{ mb: 2, textAlign: 'center' }}>{error}</Typography>}
        <form onSubmit={handleLogin}>
          <TextField
            label="Nom d'utilisateur"
            variant="outlined"
            fullWidth
            margin="normal"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            sx={{ bgcolor: 'background.paper' }}
          />
          <TextField
            label="Mot de passe"
            type="password"
            variant="outlined"
            fullWidth
            margin="normal"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            sx={{ bgcolor: 'background.paper' }}
          />
          <Button
            type="submit"
            variant="contained"
            fullWidth
            sx={{ mt: 2, bgcolor: 'primary.main', '&:hover': { bgcolor: 'secondary.main' }, color: 'primary.contrastText' }}
          >
            Se connecter
          </Button>
        </form>
        <Button
          component={Link}
          to="/"
          fullWidth
          sx={{ mt: 1, color: 'primary.main' }}
        >
          Annuler
        </Button>
      </Paper>
    </Box>
  );
}

function MainApp() {
  const [dcis, setDcis] = useState([]);
  const [families, setFamilies] = useState([]);
  const [selectedDci, setSelectedDci] = useState('');
  const [selectedFamily, setSelectedFamily] = useState('');
  const [itemSearchTerm, setItemSearchTerm] = useState('');
  const [denominationSearchTerm, setDenominationSearchTerm] = useState('');
  const [initialFormes, setInitialFormes] = useState([]);
  const [formes, setFormes] = useState([]);
  const [lastValidFormes, setLastValidFormes] = useState([]);
  const [selectedForme, setSelectedForme] = useState('');
  const [inclusiveSearch, setInclusiveSearch] = useState(false);
  const [medicaments, setMedicaments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [activeSection, setActiveSection] = useState('DCI');
  const [page, setPage] = useState(0);
  const [totalItems, setTotalItems] = useState(0);
  const [openIndication, setOpenIndication] = useState(false);
  const [selectedIndication, setSelectedIndication] = useState('');
  const [selectedMGarde, setSelectedMGarde] = useState('');
  const [selectedMedName, setSelectedMedName] = useState('');
  const [selectedMedDetails, setSelectedMedDetails] = useState({});
  const [selectedContraindications, setSelectedContraindications] = useState([]);
  const [tabValue, setTabValue] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [triggerScroll, setTriggerScroll] = useState(false);
  const [sortColumn, setSortColumn] = useState('name');
  const [sortDirection, setSortDirection] = useState('asc');
  const [reimbursementFilter, setReimbursementFilter] = useState('Tous');
  const [ictxFilter, setIctxFilter] = useState(0); // État pour le filtre ictx
  const itemsPerPage = 13;
  const cache = useRef(new Map());
  const highlightedRefs = useRef([]);
  const { toggleTheme, themeMode } = useContext(ThemeContext);

  const headerTypes = {
    'INDICATIONS THÉRAPEUTIQUES': 1,
    'SURDOSAGE': 2,
    'SÉCURITE PRÉCLINIQUE': 2,
    'R.M.O - RÉF. MÉDICALES OPPOSABLES': 2,
    'PROCRÉATION & ALLAITEMENT': 2,
    'POSOLOGIE USUELLE & ADMINISTRATION': 1,
    'PHARMACOCINÉTIQUE': 2,
    'MISES EN GARDE & PRÉCAUTIONS': 2,
    'MANIPULATION & ÉLIMINATION': 2,
    'MANIPULATION': 2,
    'INTÉRACTIONS': 2,
    'INCOMPATIBILITÉS': 2,
    'EFFETS INDÉSIRABLES': 2,
    'DONNÉES PHARMACOLOGIQUES': 2,
    'CONTRINDICATIONS': 2,
    'CONDUITE AUTOMOBILE & MACHINE': 2,
    'CONDITIONS DE CONSERVATION': 2,
    'PHARMACODYNAMIE': 2,
    'Posologie :': 3,
    'Mode d\'administration :': 3,
    'Précautions d\'emploi :': 3,
    'DECONSEILLE :': 4,
    'Déconseillées :': 4,
    'Mises en garde :': 4,
    'A prendre en compte :': 4,
    '* Posologie :': 4,
    '* Mode d\'administration :': 3,
    '* A prendre en compte :': 4,
    '* Précautions d\'emploi :': 4,
    '* Mises en garde :': 4,
    '* Grossesse :': 4,
    '* Allaitement :': 4,
    '- Allaitement :': 4,
    '- Contre-indiquées :': 4,
    '- Nécessitant des précautions d\'emploi :': 4,
  };

  const normalizeText = (text) => {
    return text
      ? text
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
      : '';
  };

  const parseIndication = (text, searchTerm = '') => {
    if (!text) {
      console.log('🔍 No text provided for parsing');
      return (
        <Typography sx={{ fontSize: '0.75rem', fontWeight: 'normal', color: 'secondary.main' }}>
          Aucune information disponible.
        </Typography>
      );
    }

    console.log('🔍 Parsing text for search term:', searchTerm);
    console.log('🔍 Text preview:', text.substring(0, 100) + (text.length > 100 ? '...' : ''));

    highlightedRefs.current = [];

    const sections = text.split(/\[x\]\s*/).filter(section => section.trim());

    const highlightText = (text, term) => {
      if (!term) return text;
      const normalizedTerm = normalizeText(term);
      const regex = new RegExp(`(${normalizedTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
      let matchIndex = 0;
      return text.split(new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi')).map((part, index) => {
        if (regex.test(normalizeText(part))) {
          matchIndex++;
          return (
            <span
              key={`${index}-${matchIndex}`}
              ref={el => el && highlightedRefs.current.push(el)}
              style={{ backgroundColor: themeMode === 'dark' ? '#90CAF9' : '#60A5FA', color: '#FFFFFF' }}
            >
              {part}
            </span>
          );
        }
        return part;
      });
    };

    console.log('🔍 Sections found:', sections.length);

    return sections.map((section, index) => {
      const lines = section.split('\n').map(line => line.trim()).filter(line => line);
      console.log(`🔍 Section ${index} lines:`, JSON.stringify(lines));

      let title = '';
      let content = [];
      let headerType = null;

      const firstLine = lines[0] || '';
      headerType = Object.keys(headerTypes).find(header => 
        firstLine.toLowerCase().startsWith(header.toLowerCase())
      ) || null;
      if (headerType) {
        title = headerType;
        const contentStartIndex = firstLine.indexOf(headerType) + headerType.length;
        const firstLineContent = firstLine.slice(contentStartIndex).trim();
        content = firstLineContent ? [firstLineContent, ...lines.slice(1)] : lines.slice(1);
      } else {
        title = firstLine;
        content = lines.slice(1);
      }

      console.log(`🔍 Section ${index} - Title: "${title}", HeaderType: "${headerType || 'none'}", Content:`, JSON.stringify(content));

      const elements = [];
      let currentList = null;
      let i = 0;
      while (i < content.length) {
        const line = content[i];
        console.log(`🔍 Processing content line ${i}: "${line}"`);

        const subHeader = Object.keys(headerTypes).find(header => 
          line.toLowerCase().startsWith(header.toLowerCase())
        );
        if (subHeader) {
          const subTitle = subHeader;
          const subHeaderType = subHeader;
          const contentStartIndex = line.indexOf(subHeader) + subHeader.length;
          const subContent = line.slice(contentStartIndex).trim();
          console.log(`🔍 Sub-section - Title: "${subTitle}", HeaderType: "${subHeaderType}", Sub-content: "${subContent}"`);

          elements.push({
            type: 'subHeader',
            title: subTitle,
            headerType: subHeaderType,
            content: subContent ? [subContent] : []
          });

          const subSectionContent = [];
          i++;
          while (i < content.length && !Object.keys(headerTypes).some(header => content[i].toLowerCase().startsWith(header.toLowerCase()))) {
            subSectionContent.push(content[i]);
            i++;
          }
          if (subSectionContent.length) {
            elements[elements.length - 1].content.push(...subSectionContent);
          }
          continue;
        }

        if (line.startsWith('- ')) {
          if (!currentList) {
            currentList = [];
            elements.push(currentList);
          }
          currentList.push(line.replace(/^- /, ''));
        } else {
          currentList = null;
          if (line.startsWith('* ')) {
            elements.push({ type: 'highlighted', text: line.replace(/^\* /, '') });
          } else if (line) {
            elements.push({ type: 'normal', text: line });
          }
        }
        i++;
      }

      return (
        <Box key={index} sx={{ mb: 2 }}>
          <Typography
            variant="h6"
            sx={{
              fontFamily: 'Arial Black',
              fontSize: headerTypes[headerType] >= 1 && headerTypes[headerType] <= 2 ? '1.2rem' : '0.85rem',
              fontWeight: 'bold',
              color: headerTypes[headerType] >= 3 && headerTypes[headerType] <= 4 ? 'secondary.main' : 'text.primary',
              mb: 0.5,
            }}
          >
            {highlightText(title, searchTerm)}
          </Typography>
          {elements.length > 0 ? (
            elements.map((element, i) => {
              if (element.type === 'subHeader') {
                return (
                  <Box key={i} sx={{ ml: 2, mb: 1 }}>
                    <Typography
                      variant="h6"
                      sx={{
                        fontFamily: 'Arial Black',
                        fontSize: '0.85rem',
                        fontWeight: 'bold',
                        color: headerTypes[element.headerType] >= 3 && headerTypes[headerType] <= 4 ? 'secondary.main' : 'text.primary',
                        mb: 0.5,
                      }}
                    >
                      {highlightText(element.title, searchTerm)}
                    </Typography>
                    {element.content.length > 0 ? (
                      element.content.map((subLine, j) => (
                        <Typography
                          key={j}
                          sx={{
                            fontSize: '0.75rem',
                            lineHeight: 1.3,
                            mb: 0.5,
                            color: subLine.startsWith('* ') ? 'secondary.main' : 'text.primary',
                            fontWeight: 'normal',
                            fontFamily: 'Arial, sans-serif',
                          }}
                        >
                          {highlightText(subLine.startsWith('* ') ? subLine.replace(/^\* /, '') : subLine, searchTerm)}
                        </Typography>
                      ))
                    ) : (
                      <Typography sx={{ fontSize: '0.75rem', color: 'secondary.main', fontWeight: 'normal', fontFamily: 'Arial, sans-serif', lineHeight: 1.3 }}>
                        Aucune information supplémentaire.
                      </Typography>
                    )}
                  </Box>
                );
              }
              if (Array.isArray(element)) {
                return (
                  <ul key={i} className="indication-list">
                    {element.map((item, j) => (
                      <li key={j} style={{ fontSize: '0.75rem', lineHeight: 1.3, marginBottom: '4px', color: 'text.primary', fontWeight: 'normal', fontFamily: 'Arial, sans-serif' }}>
                        {highlightText(item, searchTerm)}
                      </li>
                    ))}
                  </ul>
                );
              }
              return (
                <Typography
                  key={i}
                  sx={{
                    fontSize: '0.75rem',
                    lineHeight: 1.3,
                    mb: 0.5,
                    color: element.type === 'highlighted' ? 'secondary.main' : 'text.primary',
                    fontWeight: 'normal',
                    fontFamily: 'Arial, sans-serif',
                  }}
                >
                  {highlightText(element.text, searchTerm)}
                </Typography>
              );
            })
          ) : (
            <Typography sx={{ fontSize: '0.75rem', color: 'secondary.main', fontWeight: 'normal', fontFamily: 'Arial, sans-serif', lineHeight: 1.3 }}>
              Aucune information supplémentaire.
            </Typography>
          )}
        </Box>
      );
    });
  };

const handleNameClick = async (med) => {
  console.log('🔄 Opening details for:', med?.name || 'Unknown');
  setSelectedMedName(med?.name || 'N/A');
  setSelectedIndication(med?.indication || '');
  setSelectedMGarde(med?.mGarde || '');
  setSelectedMedDetails({
    dci: med?.dci || 'N/A',
    specialite: med?.specialite || 'N/A',
    famille: med?.family || 'N/A',
    labo: med?.labo || 'N/A',
    icamount: med?.icamount || 'N/A',
    ocamount: med?.ocamount || 'N/A',
    netprice: med?.netprice || 'N/A',
    isic: med?.isic === 1 || med?.isic === '1' ? 'Remboursable' : med?.isic === 0 || med?.isic === '0' ? 'Non remboursable' : med?.isic || 'N/A',
    isap: med?.isap === 1 || med?.isap === '1' ? 'Oui' : med?.isap === 0 || med?.isap === '0' ? 'Non' : med?.isap || 'N/A',
    veic: med?.veic ,
    ictx: med?.ictx ? `${Math.round(parseFloat(med.ictx))}%` : 'N/A',
    tableau: med?.tableau ,
    pamount: med?.pamount 
  });

  try {
    if (!med?.dci) {
      console.warn('⚠️ No DCI provided for contraindications fetch');
      setSelectedContraindications([]);
      setError('Aucun DCI spécifié pour récupérer les contre-indications.');
      return;
    }

    console.log('🔍 Fetching contraindications for DCI:', med.dci);
    const response = await axios.get('http://localhost:5000/api/contraindications', {
      params: { dci: med.dci }
    });

    console.log('✅ Contraindications response:', response.data);
    if (Array.isArray(response.data) && response.data.length > 0) {
      setSelectedContraindications(response.data);
      setError(null);
    } else {
      console.warn('⚠️ No contraindications found for DCI:', med.dci);
      setSelectedContraindications([]);
      setError('Aucune contre-indication trouvée pour ce DCI.');
    }
  } catch (err) {
    console.error('❌ Error fetching contraindications:', err.message, err.response?.data);
    setSelectedContraindications([]);
    setError('Erreur lors de la récupération des contre-indications. Vérifiez que le serveur est en cours d\'exécution.');
  }

  setTabValue(0);
  setSearchTerm('');
  setOpenIndication(true);
};

  const handleSearchKeyDown = (event) => {
    if (event.key === 'Enter' && searchTerm) {
      event.preventDefault();
      event.stopPropagation();
      console.log('🔍 Enter pressed for term:', searchTerm);
      setTriggerScroll(true);
    }
  };

  const hasSearchTerm = (text, term) => {
    if (!text || !term) return false;
    const normalizedText = normalizeText(text);
    const normalizedTerm = normalizeText(term);
    const regex = new RegExp(normalizedTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    const result = regex.test(normalizedText);
    console.log('🔍 hasSearchTerm:', { term, normalizedTerm, textLength: text.length, result });
    return result;
  };

  useEffect(() => {
    if (triggerScroll && searchTerm) {
      console.log('🔍 Triggering scroll, refs count:', highlightedRefs.current.length);
      const tryScroll = () => {
        const firstMatch = highlightedRefs.current[0];
        if (firstMatch) {
          console.log('✅ Scrolling to first match');
          firstMatch.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else {
          console.log('❌ No matches found in refs for:', searchTerm);
          setTimeout(() => {
            console.log('🔄 Retrying scroll, refs count:', highlightedRefs.current.length);
            const retryMatch = highlightedRefs.current[0];
            if (retryMatch) {
              console.log('✅ Scrolling to first match on retry');
              retryMatch.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
          }, 100);
        }
        setTriggerScroll(false);
      };
      requestAnimationFrame(tryScroll);
    }
  }, [triggerScroll, searchTerm]);

  useEffect(() => {
    console.log('🔍 Search term or tab changed. SearchTerm:', searchTerm, 'Tab:', tabValue);
    highlightedRefs.current = [];
    const text = tabValue === 0 ? selectedIndication : selectedMGarde;
    console.log('🔍 Text to parse:', text.substring(0, 100) + (text.length > 100 ? '...' : ''));
  }, [searchTerm, tabValue, selectedIndication, selectedMGarde]);

  useEffect(() => {
    console.log('🔍 Post-render refs count:', highlightedRefs.current.length);
  }, [selectedIndication, selectedMGarde, searchTerm, tabValue]);

  useEffect(() => {
    console.log('🔍 Initial fetch: DCIs and filters');
    axios.get('http://localhost:5000/api/dcis')
      .then(response => {
        console.log('✅ DCIs reçus :', response.data);
        if (Array.isArray(response.data)) {
          setDcis(response.data);
        } else {
          console.error('❌ Les DCIs reçus ne sont pas un tableau !', response.data);
          setError('Erreur lors du chargement des DCIs. Vérifiez que le serveur MySQL est en cours d\'exécution.');
        }
      })
      .catch(err => {
        console.error('❌ Erreur fetch DCIs :', err.message);
        setError('Erreur lors du chargement des DCIs. Vérifiez que le serveur MySQL est en cours d\'exécution.');
      });

    axios.get('http://localhost:5000/api/filters')
      .then(response => {
        console.log('✅ Filtres initiaux reçus :', response.data);
        setInitialFormes(response.data.formes || []);
        setFamilies(response.data.families || []);
        if (!selectedDci && !selectedFamily) {
          setFormes(response.data.formes || []);
        }
      })
      .catch(err => {
        console.error('❌ Erreur fetch filtres :', err.message);
        setError('Erreur lors du chargement des filtres. Vérifiez que le serveur MySQL est en cours d\'exécution.');
      });
  }, []);

  const debounce = (func, wait) => {
    let timeout;
    return (...args) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => func.apply(null, args), wait);
    };
  };

  const sortMedicaments = (data, column, direction) => {
    const filteredData = data.filter(med => 
      ictxFilter === 0 || (med.ictx && parseFloat(med.ictx) >= ictxFilter)
    );
    return filteredData.sort((a, b) => {
      if (column === 'number') {
        const indexA = page * itemsPerPage + data.indexOf(a) + 1;
        const indexB = page * itemsPerPage + data.indexOf(b) + 1;
        return direction === 'asc' ? indexA - indexB : indexB - indexA;
      }
      const valueA = a[column] || '';
      const valueB = b[column] || '';
      return direction === 'asc'
        ? valueA.localeCompare(valueB, undefined, { sensitivity: 'base' })
        : valueB.localeCompare(valueA, undefined, { sensitivity: 'base' });
    });
  };

  const fetchMedications = useCallback((section, dci, family, itemName, forme, pageNum, inclusive) => {
    if ((section === 'DCI' && dci) || (section === 'Famille' && family) || (section === 'Denomination' && itemName)) {
      const cacheKey = `${section}:${dci || family || itemName}:${forme || ''}:${pageNum}:${inclusive || false}`;
      if (cache.current.has(cacheKey)) {
        console.log('✅ Using cached data for:', cacheKey);
        const { medications, formes, total } = cache.current.get(cacheKey);
        setMedicaments(medications);
        setTotalItems(total);
        if (!forme && !itemName && section !== 'Denomination') {
          setFormes(formes);
          setLastValidFormes(formes);
        }
        setLoading(false);
        setError(null);
        return;
      }

      console.log('🔍 Fetching medications for', section, ':', { dci, family, itemName, forme, page: pageNum, inclusive });
      setLoading(true);
      setError(null);

      let endpoint = '';
      const params = { page: pageNum + 1, limit: itemsPerPage };
      if (section === 'DCI') {
        endpoint = '/api/medicaments';
        params.dci_name = dci;
        params.inclusive = inclusive ? 'true' : 'false';
        if (itemName) params.item_name = itemName;
        if (forme) params.forme = forme;
      } else if (section === 'Famille') {
        endpoint = '/api/medicaments/family';
        params.family = family;
        if (itemName) params.item_name = itemName;
        if (forme) params.forme = forme;
      } else if (section === 'Denomination') {
        endpoint = '/api/medicaments/name';
        params.item_name = itemName;
      }

      axios.get(`http://localhost:5000${endpoint}`, { params })
        .then(response => {
          console.log('✅ Médicaments, total, et formes reçus :', response.data);
          if (Array.isArray(response.data.medications) && typeof response.data.total === 'number') {
            setMedicaments(response.data.medications);
            setTotalItems(response.data.total);
            if (!forme && !itemName && section !== 'Denomination') {
              setFormes(response.data.formes || []);
              setLastValidFormes(response.data.formes || []);
            }
            cache.current.set(cacheKey, {
              medications: response.data.medications,
              formes: response.data.formes || [],
              total: response.data.total
            });
            setLoading(false);
          } else {
            console.error('❌ Données reçues invalides !', response.data);
            setMedicaments([]);
            setTotalItems(0);
            if (section !== 'Denomination') {
              setFormes(lastValidFormes.length ? lastValidFormes : initialFormes);
            }
            setError('Erreur dans les données reçues');
            setLoading(false);
          }
        })
        .catch(err => {
          console.error('❌ Erreur fetch médicaments :', err.message);
          setMedicaments([]);
          setTotalItems(0);
          if (section !== 'Denomination') {
            setFormes(lastValidFormes.length ? lastValidFormes : initialFormes);
          }
          setError('Erreur lors de la recherche des médicaments. Vérifiez que le serveur MySQL est en cours d\'exécution.');
          setLoading(false);
        });
    } else {
      console.log('🔍 Resetting medications and formes: No DCI, Family, or Name selected');
      setMedicaments([]);
      setTotalItems(0);
      setFormes(initialFormes);
      setSelectedForme('');
      setItemSearchTerm('');
      setDenominationSearchTerm('');
      setInclusiveSearch(false);
      setReimbursementFilter('Tous');
      setIctxFilter(0);
      setLoading(false);
    }
  }, [initialFormes, lastValidFormes]);

  const debouncedFetchMedications = useCallback(debounce((...args) => fetchMedications(...args), 300), [fetchMedications]);

  const prevDci = useRef('');
  const prevFamily = useRef('');
  const prevForme = useRef('');
  const prevItemSearchTerm = useRef('');
  const prevDenominationSearchTerm = useRef('');
  const prevInclusiveSearch = useRef(false);

  useEffect(() => {
    if (activeSection === 'DCI' && (
      selectedDci !== prevDci.current ||
      selectedForme !== prevForme.current ||
      itemSearchTerm !== prevItemSearchTerm.current ||
      inclusiveSearch !== prevInclusiveSearch.current
    )) {
      setPage(0);
      setReimbursementFilter('Tous');
      setIctxFilter(0);
      debouncedFetchMedications('DCI', selectedDci, null, itemSearchTerm, selectedForme, 0, inclusiveSearch);
      prevDci.current = selectedDci;
      prevForme.current = selectedForme;
      prevItemSearchTerm.current = itemSearchTerm;
      prevInclusiveSearch.current = inclusiveSearch;
    } else if (activeSection === 'Famille' && (
      selectedFamily !== prevFamily.current ||
      selectedForme !== prevForme.current ||
      itemSearchTerm !== prevItemSearchTerm.current
    )) {
      setPage(0);
      setReimbursementFilter('Tous');
      setIctxFilter(0);
      debouncedFetchMedications('Famille', null, selectedFamily, itemSearchTerm, selectedForme, 0, false);
      prevFamily.current = selectedFamily;
      prevForme.current = selectedForme;
      prevItemSearchTerm.current = itemSearchTerm;
    } else if (activeSection === 'Denomination' && (
      denominationSearchTerm !== prevDenominationSearchTerm.current
    )) {
      setPage(0);
      setReimbursementFilter('Tous');
      setIctxFilter(0);
      debouncedFetchMedications('Denomination', null, null, denominationSearchTerm, null, 0, false);
      prevDenominationSearchTerm.current = denominationSearchTerm;
    } else {
      debouncedFetchMedications(activeSection, selectedDci, selectedFamily, activeSection === 'Denomination' ? denominationSearchTerm : itemSearchTerm, selectedForme, page, inclusiveSearch);
    }
  }, [selectedDci, selectedFamily, selectedForme, itemSearchTerm, denominationSearchTerm, inclusiveSearch, page, activeSection, ictxFilter, debouncedFetchMedications]);

  const menuItems = [
    {
      name: 'Denomination',
      icon: <Description />,
      component: (
        <Box sx={{ minHeight: '400px', bgcolor: 'background.paper', p: 3, borderRadius: '8px' }}>
          <Typography variant="h5" gutterBottom sx={{ fontSize: '1.25rem', color: 'primary.main' }}>Recherche par Dénomination</Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
            <Autocomplete
              freeSolo
              options={medicaments.map(med => med.name || '')}
              inputValue={denominationSearchTerm}
              onInputChange={(event, newValue) => {
                console.log('🔄 Denomination search term changed to:', newValue);
                setDenominationSearchTerm(newValue || '');
                setPage(0);
                setReimbursementFilter('Tous');
                setIctxFilter(0);
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Rechercher un médicament par nom"
                  variant="outlined"
                  sx={{ minWidth: 300, bgcolor: 'background.paper', borderRadius: '8px' }}
                />
              )}
            />

            <Button
              variant="contained"
              onClick={() => {
                console.log('🔄 Resetting Denomination search');
                setDenominationSearchTerm('');
                setPage(0);
                setReimbursementFilter('Tous');
                setIctxFilter(0);
              }}
              sx={{ bgcolor: 'primary.main', '&:hover': { bgcolor: 'secondary.main' }, fontSize: '0.8rem', padding: '6px 12px', minWidth: '100px', borderRadius: '8px', color: 'primary.contrastText' }}
            >
              Réinitialiser
            </Button>
          </Box>
          {error && <Typography color="error" sx={{ mt: 2, fontSize: '0.9rem', color: 'error.main' }}>{error}</Typography>}
          {loading && <CircularProgress sx={{ mt: 2, width: '24px !important', height: '24px !important', color: 'primary.main' }} />}
          {!loading && medicaments.length > 0 && (
            <Box sx={{ mt: 2 }}>
              <FormControl sx={{ minWidth: 150, mb: 2, bgcolor: 'background.paper', borderRadius: '8px' }}>
                <InputLabel id="reimbursement-filter-denomination-label">Remboursement</InputLabel>
                <Select
                  labelId="reimbursement-filter-denomination-label"
                  value={reimbursementFilter}
                  label="Remboursement"
                  onChange={(e) => setReimbursementFilter(e.target.value)}
                >
                  <MenuItem value="Tous">Tous</MenuItem>
                  <MenuItem value="Remboursable">Remboursable</MenuItem>
                  <MenuItem value="Non remboursable">Non remboursable</MenuItem>
                </Select>
              </FormControl>
              <Typography variant="h6" gutterBottom sx={{ fontSize: '1rem', color: 'primary.main' }}>
                Résultats pour recherche "{denominationSearchTerm}"{ictxFilter > 0 ? `, taux ≥ ${ictxFilter}%` : ''} (Page {page + 1} sur {Math.ceil(totalItems / itemsPerPage)}) :
              </Typography>
             <Table sx={{ tableLayout: 'fixed', width: '100%', bgcolor: 'background.paper', borderRadius: '8px', border: '1px solid', borderColor: 'divider' }}>
                  <TableHead sx={{ bgcolor: 'background.default' }}>
                    <TableRow>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '20%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('name');
                          setSortDirection(sortColumn === 'name' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        Dénomination {sortColumn === 'name' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '20%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('dci');
                          setSortDirection(sortColumn === 'dci' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        DCI-association {sortColumn === 'dci' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '20%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('family');
                          setSortDirection(sortColumn === 'family' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        Famille {sortColumn === 'family' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '15%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('specialite');
                          setSortDirection(sortColumn === 'specialite' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        Spécialité {sortColumn === 'specialite' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '5%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('tableau');
                          setSortDirection(sortColumn === 'tableau' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        Tab. {sortColumn === 'tableau' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '5%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('veic');
                          setSortDirection(sortColumn === 'veic' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        VEI {sortColumn === 'veic' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '10%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('ictx');
                          setSortDirection(sortColumn === 'ictx' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        Taux.Remb {sortColumn === 'ictx' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {sortMedicaments(
                      reimbursementFilter === 'Tous'
                        ? medicaments
                        : medicaments.filter(med =>
                            reimbursementFilter === 'Remboursable'
                              ? med.isic === 1 || med.isic === '1'
                              : med.isic === 0 || med.isic === '0'
                          ),
                      sortColumn,
                      sortDirection
                    ).map((med, index) => (
                      <TableRow key={med.id || index} sx={{ height: '35px', '&:hover': { bgcolor: 'action.hover' } }}>
                        <TableCell sx={{ p: 0.5 }}>
                          <Typography
                            sx={{ color: 'primary.main', cursor: 'pointer', textDecoration: 'underline', fontSize: '0.7rem', '&:hover': { color: 'secondary.main' } }}
                            onClick={() => handleNameClick(med)}
                          >
                            {med.name || 'N/A'}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ fontSize: '0.7rem', p: 0.5, color: 'text.primary' }}>{med.dci}</TableCell>
                        <TableCell sx={{ fontSize: '0.7rem', p: 0.5, color: 'text.primary' }}>{med.family}</TableCell>
                        <TableCell sx={{ fontSize: '0.7rem', p: 0.5, color: 'text.primary' }}>{med.specialite}</TableCell>
                        <TableCell sx={{ fontSize: '0.7rem', p: 0.5, color: 'text.primary' }}>{med.tableau}</TableCell>
                        <TableCell sx={{ fontSize: '0.7rem', p: 0.5, color: 'text.primary' }}>{med.veic}</TableCell>
                        <TableCell sx={{ fontSize: '0.7rem', p: 0.5, color: 'text.primary' }}>{med.ictx ? `${Math.round(parseFloat(med.ictx))}%` : 'N/A'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              <Box sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}>
                <ReactPaginate
                  previousLabel={'Précédent'}
                  nextLabel={'Suivant'}
                  breakLabel={'...'}
                  pageCount={Math.ceil(totalItems / itemsPerPage)}
                  marginPagesDisplayed={2}
                  pageRangeDisplayed={5}
                  onPageChange={({ selected }) => setPage(selected)}
                  containerClassName={'pagination'}
                  activeClassName={'active'}
                  pageClassName={'page-item'}
                  pageLinkClassName={'page-link'}
                  previousClassName={'page-item'}
                  nextClassName={'page-item'}
                  previousLinkClassName={'page-link'}
                  nextLinkClassName={'page-link'}
                  breakClassName={'page-item'}
                  breakLinkClassName={'page-link'}
                  forcePage={page}
                />
              </Box>
            </Box>
          )}
          {!loading && medicaments.length === 0 && denominationSearchTerm && !error && (
            <Typography sx={{ mt: 2, fontSize: '0.9rem', color: 'text.primary' }}>
              Aucun médicament trouvé pour recherche "{denominationSearchTerm}"{ictxFilter > 0 ? ` avec taux ≥ ${ictxFilter}%` : ''}.
            </Typography>
          )}
        </Box>
      )
    },
    {
      name: 'DCI',
      icon: <Medication />,
      component: (
        <Box sx={{ minHeight: '400px', bgcolor: 'background.paper', p: 3, borderRadius: '8px' }}>
          <Typography variant="h5" gutterBottom sx={{ fontSize: '1.25rem', color: 'primary.main' }}>Recherche par DCI</Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
            <FormControl sx={{ minWidth: 150, bgcolor: 'background.paper', borderRadius: '8px' }}>
              <InputLabel id="dci-select-label">DCI</InputLabel>
              <Select
                labelId="dci-select-label"
                value={selectedDci}
                label="DCI"
                onChange={e => {
                  console.log('🔄 DCI changed to:', e.target.value);
                  setSelectedDci(e.target.value);
                  setSelectedForme('');
                  setItemSearchTerm('');
                  setInclusiveSearch(false);
                  setPage(0);
                  setReimbursementFilter('Tous');
                  setIctxFilter(0);
                }}
              >
                <MenuItem value="">-- Sélectionnez un DCI --</MenuItem>
                {dcis.map((dci, index) => (
                  <MenuItem key={index} value={dci.name}>{dci.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <Autocomplete
              freeSolo
              options={medicaments.map(med => med.name || '')}
              inputValue={itemSearchTerm}
              onInputChange={(event, newValue) => {
                console.log('🔄 Item search term changed to:', newValue);
                setItemSearchTerm(newValue || '');
                setPage(0);
                setReimbursementFilter('Tous');
                setIctxFilter(0);
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Rechercher un médicament"
                  variant="outlined"
                  sx={{ minWidth: 200, bgcolor: 'background.paper', borderRadius: '8px' }}
                  disabled={!selectedDci}
                />
              )}
            />
            <FormControl sx={{ minWidth: 150, bgcolor: 'background.paper', borderRadius: '8px' }} disabled={!selectedDci}>
              <InputLabel id="forme-select-label">Forme</InputLabel>
              <Select
                labelId="forme-select-label"
                value={selectedForme}
                label="Forme"
                onChange={e => {
                  console.log('🔄 Forme changed to:', e.target.value);
                  setSelectedForme(e.target.value);
                  setPage(0);
                  setReimbursementFilter('Tous');
                  setIctxFilter(0);
                }}
              >
                <MenuItem value="">Toutes</MenuItem>
                {formes.map(forme => (
                  <MenuItem key={forme} value={forme}>{forme}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl sx={{ minWidth: 150, bgcolor: 'background.paper', borderRadius: '8px' }} disabled={!selectedDci}>
              <InputLabel id="inclusive-select-label">Recherche Inclusive</InputLabel>
              <Select
                labelId="inclusive-select-label"
                value={inclusiveSearch ? 'Oui' : 'Non'}
                label="Recherche Inclusive"
                onChange={e => {
                  console.log('🔄 Inclusive search changed to:', e.target.value);
                  setInclusiveSearch(e.target.value === 'Oui');
                  setPage(0);
                  setReimbursementFilter('Tous');
                  setIctxFilter(0);
                }}
              >
                <MenuItem value="Non">Non</MenuItem>
                <MenuItem value="Oui">Oui</MenuItem>
              </Select>
            </FormControl>
            
            <Button
              variant="contained"
              onClick={() => {
                console.log('🔄 Resetting DCI selections');
                setSelectedDci('');
                setSelectedForme('');
                setItemSearchTerm('');
                setInclusiveSearch(false);
                setPage(0);
                setReimbursementFilter('Tous');
                setIctxFilter(0);
              }}
              sx={{ bgcolor: 'primary.main', '&:hover': { bgcolor: 'secondary.main' }, fontSize: '0.8rem', padding: '6px 12px', minWidth: '100px', borderRadius: '8px', color: 'primary.contrastText' }}
            >
              Réinitialiser
            </Button>
          </Box>
          {error && <Typography color="error" sx={{ mt: 2, fontSize: '0.9rem', color: 'error.main' }}>{error}</Typography>}
          {loading && <CircularProgress sx={{ mt: 2, width: '24px !important', height: '24px !important', color: 'primary.main' }} />}
          {!loading && medicaments.length > 0 && (
            <Box sx={{ mt: 2 }}>
              <FormControl sx={{ minWidth: 150, mb: 2, bgcolor: 'background.paper', borderRadius: '8px' }}>
                <InputLabel id="reimbursement-filter-dci-label">Remboursement</InputLabel>
                <Select
                  labelId="reimbursement-filter-dci-label"
                  value={reimbursementFilter}
                  label="Remboursement"
                  onChange={(e) => setReimbursementFilter(e.target.value)}
                >
                  <MenuItem value="Tous">Tous</MenuItem>
                  <MenuItem value="Remboursable">Remboursable</MenuItem>
                  <MenuItem value="Non remboursable">Non remboursable</MenuItem>
                </Select>
              </FormControl>
              <Typography variant="h6" gutterBottom sx={{ fontSize: '1rem', color: 'primary.main' }}>
                Résultats pour "{selectedDci}"{itemSearchTerm ? `, recherche: "${itemSearchTerm}"` : ''}{ictxFilter > 0 ? `, taux ≥ ${ictxFilter}%` : ''} (Page {page + 1} sur {Math.ceil(totalItems / itemsPerPage)}) :
              </Typography>
             <Table sx={{ tableLayout: 'fixed', width: '100%', bgcolor: 'background.paper', borderRadius: '8px', border: '1px solid', borderColor: 'divider' }}>
                  <TableHead sx={{ bgcolor: 'background.default' }}>
                    <TableRow>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '20%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('name');
                          setSortDirection(sortColumn === 'name' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        Dénomination {sortColumn === 'name' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '20%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('dci');
                          setSortDirection(sortColumn === 'dci' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        DCI-association {sortColumn === 'dci' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '20%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('family');
                          setSortDirection(sortColumn === 'family' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        Famille {sortColumn === 'family' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '15%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('specialite');
                          setSortDirection(sortColumn === 'specialite' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        Spécialité {sortColumn === 'specialite' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '5%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('tableau');
                          setSortDirection(sortColumn === 'tableau' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        Tab. {sortColumn === 'tableau' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '5%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('veic');
                          setSortDirection(sortColumn === 'veic' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        VEI {sortColumn === 'veic' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '10%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('ictx');
                          setSortDirection(sortColumn === 'ictx' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        Taux.Remb {sortColumn === 'ictx' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {sortMedicaments(
                      reimbursementFilter === 'Tous'
                        ? medicaments
                        : medicaments.filter(med =>
                            reimbursementFilter === 'Remboursable'
                              ? med.isic === 1 || med.isic === '1'
                              : med.isic === 0 || med.isic === '0'
                          ),
                      sortColumn,
                      sortDirection
                    ).map((med, index) => (
                      <TableRow key={med.id || index} sx={{ height: '35px', '&:hover': { bgcolor: 'action.hover' } }}>
                        <TableCell sx={{ p: 0.5 }}>
                          <Typography
                            sx={{ color: 'primary.main', cursor: 'pointer', textDecoration: 'underline', fontSize: '0.7rem', '&:hover': { color: 'secondary.main' } }}
                            onClick={() => handleNameClick(med)}
                          >
                            {med.name || 'N/A'}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ fontSize: '0.7rem', p: 0.5, color: 'text.primary' }}>{med.dci}</TableCell>
                        <TableCell sx={{ fontSize: '0.7rem', p: 0.5, color: 'text.primary' }}>{med.family}</TableCell>
                        <TableCell sx={{ fontSize: '0.7rem', p: 0.5, color: 'text.primary' }}>{med.specialite}</TableCell>
                        <TableCell sx={{ fontSize: '0.7rem', p: 0.5, color: 'text.primary' }}>{med.tableau}</TableCell>
                        <TableCell sx={{ fontSize: '0.7rem', p: 0.5, color: 'text.primary' }}>{med.veic}</TableCell>
                        <TableCell sx={{ fontSize: '0.7rem', p: 0.5, color: 'text.primary' }}>{med.ictx ? `${Math.round(parseFloat(med.ictx))}%` : 'N/A'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              <Box sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}>
                <ReactPaginate
                  previousLabel={'Précédent'}
                  nextLabel={'Suivant'}
                  breakLabel={'...'}
                  pageCount={Math.ceil(totalItems / itemsPerPage)}
                  marginPagesDisplayed={2}
                  pageRangeDisplayed={5}
                  onPageChange={({ selected }) => setPage(selected)}
                  containerClassName={'pagination'}
                  activeClassName={'active'}
                  pageClassName={'page-item'}
                  pageLinkClassName={'page-link'}
                  previousClassName={'page-item'}
                  nextClassName={'page-item'}
                  previousLinkClassName={'page-link'}
                  nextLinkClassName={'page-link'}
                  breakClassName={'page-item'}
                  breakLinkClassName={'page-link'}
                  forcePage={page}
                />
              </Box>
            </Box>
          )}
          {!loading && medicaments.length === 0 && selectedDci && !error && (
            <Typography sx={{ mt: 2, fontSize: '0.9rem', color: 'text.primary' }}>
              Aucun médicament trouvé pour "{selectedDci}"{itemSearchTerm ? ` avec recherche "${itemSearchTerm}"` : ''}{ictxFilter > 0 ? `, taux ≥ ${ictxFilter}%` : ''}.
            </Typography>
          )}
        </Box>
      )
    },
    {
      name: 'Famille',
      icon: <Category />,
      component: (
        <Box sx={{ minHeight: '400px', bgcolor: 'background.paper', p: 3, borderRadius: '8px' }}>
          <Typography variant="h5" gutterBottom sx={{ fontSize: '1.25rem', color: 'primary.main' }}>Recherche par Famille</Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
            <FormControl sx={{ minWidth: 150, bgcolor: 'background.paper', borderRadius: '8px' }}>
              <InputLabel id="family-select-label">Famille</InputLabel>
              <Select
                labelId="family-select-label"
                value={selectedFamily}
                label="Famille"
                onChange={e => {
                  console.log('🔄 Family changed to:', e.target.value);
                  setSelectedFamily(e.target.value);
                  setSelectedForme('');
                  setItemSearchTerm('');
                  setPage(0);
                  setReimbursementFilter('Tous');
                  setIctxFilter(0);
                }}
              >
                <MenuItem value="">-- Sélectionnez une famille --</MenuItem>
                {families.map((family, index) => (
                  <MenuItem key={index} value={family}>{family}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <Autocomplete
              freeSolo
              options={medicaments.map(med => med.name || '')}
              inputValue={itemSearchTerm}
              onInputChange={(event, newValue) => {
                console.log('🔄 Item search term changed to:', newValue);
                setItemSearchTerm(newValue || '');
                setPage(0);
                setReimbursementFilter('Tous');
                setIctxFilter(0);
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Rechercher un médicament"
                  variant="outlined"
                  sx={{ minWidth: 200, bgcolor: 'background.paper', borderRadius: '8px' }}
                  disabled={!selectedFamily}
                />
              )}
            />
            <FormControl sx={{ minWidth: 150, bgcolor: 'background.paper', borderRadius: '8px' }} disabled={!selectedFamily}>
              <InputLabel id="forme-select-label">Forme</InputLabel>
              <Select
                labelId="forme-select-label"
                value={selectedForme}
                label="Forme"
                onChange={e => {
                  console.log('🔄 Forme changed to:', e.target.value);
                  setSelectedForme(e.target.value);
                  setPage(0);
                  setReimbursementFilter('Tous');
                  setIctxFilter(0);
                }}
              >
                <MenuItem value="">Toutes</MenuItem>
                {formes.map(forme => (
                  <MenuItem key={forme} value={forme}>{forme}</MenuItem>
                ))}
              </Select>
            </FormControl>
           
            <Button
              variant="contained"
              onClick={() => {
                console.log('🔄 Resetting Famille selections');
                setSelectedFamily('');
                setSelectedForme('');
                setItemSearchTerm('');
                setPage(0);
                setReimbursementFilter('Tous');
                setIctxFilter(0);
              }}
              sx={{ bgcolor: 'primary.main', '&:hover': { bgcolor: 'secondary.main' }, fontSize: '0.8rem', padding: '6px 12px', minWidth: '100px', borderRadius: '8px', color: 'primary.contrastText' }}
            >
              Réinitialiser
            </Button>
          </Box>
          {error && <Typography color="error" sx={{ mt: 2, fontSize: '0.9rem', color: 'error.main' }}>{error}</Typography>}
          {loading && <CircularProgress sx={{ mt: 2, width: '24px !important', height: '24px !important', color: 'primary.main' }} />}
          {!loading && medicaments.length > 0 && (
            <Box sx={{ mt: 2 }}>
              <FormControl sx={{ minWidth: 150, mb: 2, bgcolor: 'background.paper', borderRadius: '8px' }}>
                <InputLabel id="reimbursement-filter-family-label">Remboursement</InputLabel>
                <Select
                  labelId="reimbursement-filter-family-label"
                  value={reimbursementFilter}
                  label="Remboursement"
                  onChange={(e) => setReimbursementFilter(e.target.value)}
                >
                  <MenuItem value="Tous">Tous</MenuItem>
                  <MenuItem value="Remboursable">Remboursable</MenuItem>
                  <MenuItem value="Non remboursable">Non remboursable</MenuItem>
                </Select>
              </FormControl>
              <Typography variant="h6" gutterBottom sx={{ fontSize: '1rem', color: 'primary.main' }}>
                Résultats pour famille "{selectedFamily}"{itemSearchTerm ? `, recherche: "${itemSearchTerm}"` : ''}{ictxFilter > 0 ? `, taux ≥ ${ictxFilter}%` : ''} (Page {page + 1} sur {Math.ceil(totalItems / itemsPerPage)}) :
              </Typography>
                  <Table sx={{ tableLayout: 'fixed', width: '100%', bgcolor: 'background.paper', borderRadius: '8px', border: '1px solid', borderColor: 'divider' }}>
                  <TableHead sx={{ bgcolor: 'background.default' }}>
                    <TableRow>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '20%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('name');
                          setSortDirection(sortColumn === 'name' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        Dénomination {sortColumn === 'name' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '20%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('dci');
                          setSortDirection(sortColumn === 'dci' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        DCI-association {sortColumn === 'dci' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '20%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('family');
                          setSortDirection(sortColumn === 'family' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        Famille {sortColumn === 'family' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '15%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('specialite');
                          setSortDirection(sortColumn === 'specialite' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        Spécialité {sortColumn === 'specialite' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '5%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('tableau');
                          setSortDirection(sortColumn === 'tableau' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        Tab. {sortColumn === 'tableau' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '5%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('veic');
                          setSortDirection(sortColumn === 'veic' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        VEI {sortColumn === 'veic' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                      <TableCell
                        sx={{ fontSize: '0.75rem', fontWeight: 'bold', p: 0.5, width: '10%', color: 'text.primary', cursor: 'pointer' }}
                        onClick={() => {
                          setSortColumn('ictx');
                          setSortDirection(sortColumn === 'ictx' && sortDirection === 'asc' ? 'desc' : 'asc');
                        }}
                      >
                        Taux.Remb {sortColumn === 'ictx' && (sortDirection === 'asc' ? '↑' : '↓')}
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {sortMedicaments(
                      reimbursementFilter === 'Tous'
                        ? medicaments
                        : medicaments.filter(med =>
                            reimbursementFilter === 'Remboursable'
                              ? med.isic === 1 || med.isic === '1'
                              : med.isic === 0 || med.isic === '0'
                          ),
                      sortColumn,
                      sortDirection
                    ).map((med, index) => (
                      <TableRow key={med.id || index} sx={{ height: '35px', '&:hover': { bgcolor: 'action.hover' } }}>
                        <TableCell sx={{ p: 0.5 }}>
                          <Typography
                            sx={{ color: 'primary.main', cursor: 'pointer', textDecoration: 'underline', fontSize: '0.7rem', '&:hover': { color: 'secondary.main' } }}
                            onClick={() => handleNameClick(med)}
                          >
                            {med.name || 'N/A'}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ fontSize: '0.7rem', p: 0.5, color: 'text.primary' }}>{med.dci}</TableCell>
                        <TableCell sx={{ fontSize: '0.7rem', p: 0.5, color: 'text.primary' }}>{med.family}</TableCell>
                        <TableCell sx={{ fontSize: '0.7rem', p: 0.5, color: 'text.primary' }}>{med.specialite}</TableCell>
                        <TableCell sx={{ fontSize: '0.7rem', p: 0.5, color: 'text.primary' }}>{med.tableau}</TableCell>
                        <TableCell sx={{ fontSize: '0.7rem', p: 0.5, color: 'text.primary' }}>{med.veic}</TableCell>
                        <TableCell sx={{ fontSize: '0.7rem', p: 0.5, color: 'text.primary' }}>{med.ictx ? `${Math.round(parseFloat(med.ictx))}%` : 'N/A'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              <Box sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}>
                <ReactPaginate
                  previousLabel={'Précédent'}
                  nextLabel={'Suivant'}
                  breakLabel={'...'}
                  pageCount={Math.ceil(totalItems / itemsPerPage)}
                  marginPagesDisplayed={2}
                  pageRangeDisplayed={5}
                  onPageChange={({ selected }) => setPage(selected)}
                  containerClassName={'pagination'}
                  activeClassName={'active'}
                  pageClassName={'page-item'}
                  pageLinkClassName={'page-link'}
                  previousClassName={'page-item'}
                  nextClassName={'page-item'}
                  previousLinkClassName={'page-link'}
                  nextLinkClassName={'page-link'}
                  breakClassName={'page-item'}
                  breakLinkClassName={'page-link'}
                  forcePage={page}
                />
              </Box>
            </Box>
          )}
          {!loading && medicaments.length === 0 && selectedFamily && !error && (
            <Typography sx={{ mt: 2, fontSize: '0.9rem', color: 'text.primary' }}>
              Aucun médicament trouvé pour famille "{selectedFamily}"{itemSearchTerm ? ` avec recherche "${itemSearchTerm}"` : ''}{ictxFilter > 0 ? `, taux ≥ ${ictxFilter}%` : ''}.
            </Typography>
          )}
        </Box>
      )
    },
  ];

  return (
    <Box sx={{ display: 'flex' }}>
      <AppBar position="fixed" sx={{ bgcolor: 'primary.main', boxShadow: '0 2px 6px rgba(0, 0, 0, 0.1)' }}>
        <Toolbar>
          <Typography variant="h6" sx={{ flexGrow: 1, fontSize: '1.1rem', color: 'primary.contrastText' }}>
            Recherche de Médicaments
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography sx={{ color: 'primary.contrastText', fontSize: '0.9rem' }}>
              Mode sombre
            </Typography>
            <Switch
              checked={themeMode === 'dark'}
              onChange={toggleTheme}
              color="secondary"
              aria-label="Basculer entre mode clair et sombre"
            />
            <Button component={Link} to="/login" sx={{ color: 'primary.contrastText' }}>
              Connecter
            </Button>
          </Box>
        </Toolbar>
      </AppBar>
      <Drawer
        variant="permanent"
        sx={{
          width: 200,
          flexShrink: 0,
          '& .MuiDrawer-paper': { width: 200, boxSizing: 'border-box', marginTop: '56px', bgcolor: 'background.paper', borderRight: '1px solid', borderColor: 'divider' }
        }}
      >
        <List>
          {menuItems.map(item => (
            <ListItem
              button
              key={item.name}
              onClick={() => {
                console.log('🔄 Section changed to:', item.name);
                setActiveSection(item.name);
                setPage(0);
                setSelectedDci('');
                setSelectedFamily('');
                setSelectedForme('');
                setItemSearchTerm('');
                setDenominationSearchTerm('');
                setInclusiveSearch(false);
                setReimbursementFilter('Tous');
                setIctxFilter(0);
              }}
              sx={{
                bgcolor: activeSection === item.name ? 'primary.main' : 'background.paper',
                color: activeSection === item.name ? 'primary.contrastText' : 'text.primary',
                '&:hover': { bgcolor: 'secondary.main', color: 'secondary.contrastText' },
                padding: '8px 12px',
                borderRadius: '8px',
                m: '4px',
              }}
            >
              <ListItemIcon sx={{ color: activeSection === item.name ? 'primary.contrastText' : 'text.primary', minWidth: '36px' }}>
                {item.icon}
              </ListItemIcon>
              <ListItemText primary={item.name} sx={{ '& .MuiTypography-root': { fontSize: '0.9rem', fontWeight: 'medium' } }} />
            </ListItem>
          ))}
        </List>
      </Drawer>
<Box component="main" sx={{ flexGrow: 1, p: 3, mt: '56px', bgcolor: 'background.default' }}>
  {menuItems.find(item => item.name === activeSection)?.component}
  <Dialog
    open={openIndication}
    onClose={() => setOpenIndication(false)}
    sx={{ '& .MuiDialog-paper': { width: '1280px', height: '700px', maxWidth: 'none', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)', bgcolor: 'background.paper' } }}
  >
    <DialogTitle sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', fontWeight: 'bold', fontSize: '1rem', p: 2, borderRadius: '8px 8px 0 0' }}>
      Détails pour {selectedMedName}
    </DialogTitle>
    <Box className="med-details" sx={{ p: 1, bgcolor: 'background.paper' }}>
      <Box sx={{ display: 'flex', flexDirection: 'row', mb: 1 }}>
        <Grid container spacing={1} sx={{ flexGrow: 1, mr: 1 }}>
          {[
            { label: 'DCI', value: selectedMedDetails.dci },
            { label: 'Spécialité', value: selectedMedDetails.specialite },
            { label: 'Famille', value: selectedMedDetails.famille },
            { label: 'Labo', value: selectedMedDetails.labo },
          ].map((field, index) => (
            <Grid item xs={3} key={index} sx={{ minWidth: 0 }}>
              <Paper
                elevation={2}
                sx={{
                  p: 1,
                  borderRadius: '8px',
                  bgcolor: 'background.paper',
                  height: '60px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  border: '1px solid',
                  borderColor: 'divider',
                }}
              >
                <Typography sx={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'primary.main', mb: 0.5, lineHeight: 1.2 }}>
                  {field.label} :
                </Typography>
                <Typography
                  sx={{
                    fontSize: '0.7rem',
                    lineHeight: 1.2,
                    whiteSpace: 'normal',
                    wordBreak: 'break-word',
                    color: 'text.primary',
                  }}
                >
                  {field.value}
                </Typography>
              </Paper>
            </Grid>
          ))}
        </Grid>
        <Box sx={{ width: '400px', flexShrink: 0 }}>
          <Paper
            elevation={2}
            sx={{
              p: 1,
              borderRadius: '8px',
              bgcolor: 'background.paper',
              minHeight: '80px',
              height: 'auto',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              border: '1px solid',
              borderColor: 'divider',
              overflow: 'hidden',
            }}
          >
            <Typography sx={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'error.main', mb: 0.5, lineHeight: 1.2 }}>
              Contre-indications :
            </Typography>
            {selectedContraindications.length ? (
              <ul className="contraindication-list" sx={{ m: 0, p: 0, listStylePosition: 'inside', overflow: 'hidden' }}>
                {selectedContraindications.map((item, index) => (
                  <li key={index} style={{ fontSize: '0.7rem', lineHeight: 1.2, marginBottom: '2px', color: '#d32f2f' }}>
                    {item}
                  </li>
                ))}
              </ul>
            ) : (
              <Typography sx={{ fontSize: '0.7rem', color: '#d32f2f', lineHeight: 1.2 }}>
                Aucune
              </Typography>
            )}
          </Paper>
        </Box>
      </Box>
      <Box sx={{ p: 1, bgcolor: 'background.paper', borderRadius: '8px', border: '1px solid', borderColor: 'divider' }}>
        <Typography variant="h6" sx={{ color: 'primary.main', fontWeight: 'bold', fontSize: '0.9rem', mb: 1 }}>
          Données de la CNAM:
        </Typography>
        <Grid container spacing={1} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {[
            { label: 'Montant PEC', value: selectedMedDetails.icamount },
            { label: 'Montant non PEC', value: selectedMedDetails.ocamount },
            { label: 'Prix de vente', value: selectedMedDetails.netprice },
            { label: 'isic', value: selectedMedDetails.isic },
            { label: 'isap', value: selectedMedDetails.isap },
            { label: 'Classe VEI', value: selectedMedDetails.veic },
            { label: 'Taux', value: selectedMedDetails.ictx },
            { label: 'Tableau', value: selectedMedDetails.tableau },
            { label: 'Reg.pharmacien', value: selectedMedDetails.pamount },
          ].map((detail, index) => (
            <Chip
              key={index}
              label={`${detail.label}: ${detail.value}`}
              className="cnam-chip"
              sx={{
                fontSize: '0.8rem',
                bgcolor: 'background.default',
                color: 'text.primary',
                margin: '4px',
                borderRadius: '8px',
              }}
            />
          ))}
        </Grid>
      </Box>
    </Box>
    <Box sx={{ bgcolor: 'background.paper', borderBottom: '1px solid', borderColor: 'divider', p: 1, display: 'flex', alignItems: 'center', gap: 2 }}>
      <Tabs
        value={tabValue}
        onChange={(event, newValue) => {
          setTabValue(newValue);
          setSearchTerm('');
          setTriggerScroll(false);
        }}
        sx={{
          bgcolor: 'background.paper',
          '.MuiTab-root': {
            color: 'text.primary',
            fontSize: '0.9rem',
            fontWeight: 'bold',
            textTransform: 'none',
            borderRadius: '8px',
            m: 0.5,
            '&:hover': { bgcolor: 'secondary.main', color: 'secondary.contrastText' },
            '&.Mui-selected': { color: 'primary.contrastText', bgcolor: 'primary.main' },
          },
          '.MuiTabs-indicator': { backgroundColor: 'primary.main', height: '3px' },
        }}
      >
        <Tab label="Indications" />
        <Tab label="Mises en Garde" />
      </Tabs>
      <TextField
        label="Rechercher"
        variant="outlined"
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        onKeyDown={handleSearchKeyDown}
        sx={{
          width: '150px',
          bgcolor: 'background.paper',
          borderRadius: '8px',
          '& .MuiInputBase-root': { fontSize: '0.65rem', height: '28px' },
          '& .MuiInputLabel-root': { fontSize: '0.65rem', top: '-6px' },
          flexShrink: 0,
        }}
      />
    </Box>
    <DialogContent sx={{ bgcolor: 'background.paper', p: 2, overflowY: 'auto', maxHeight: '390px', borderRadius: '0 0 8px 8px' }}>
      <Box className="indication-content">
        {searchTerm && !hasSearchTerm(tabValue === 0 ? selectedIndication : selectedMGarde, searchTerm) && (
          <Typography sx={{ fontSize: '0.75rem', color: 'error.main', mb: 2 }}>
            Aucun résultat trouvé pour "{searchTerm}".
          </Typography>
        )}
        {tabValue === 0 ? parseIndication(selectedIndication, searchTerm) : parseIndication(selectedMGarde, searchTerm)}
      </Box>
    </DialogContent>
    <DialogActions sx={{ bgcolor: 'background.paper', p: 1, borderRadius: '0 0 8px 8px', borderTop: '1px solid', borderColor: 'divider' }}>
      <Button
        onClick={() => setOpenIndication(false)}
        sx={{ color: 'primary.main', fontSize: '0.8rem', '&:hover': { bgcolor: 'secondary.main', color: 'secondary.contrastText' } }}
      >
        Fermer
      </Button>
    </DialogActions>
  </Dialog>
</Box>
    </Box>
  );
}

function App() {
  const [ictxFilter, setIctxFilter] = useState(0); // État pour le filtre ictx
  const [themeMode, setThemeMode] = useState('light');

  const theme = createTheme({
    palette: {
      mode: themeMode,
      primary: {
        main: '#f22c50',
        contrastText: '#FFFFFF',
      },
      secondary: {
        main: '#60A5FA',
        contrastText: '#FFFFFF',
      },
      background: {
        default: themeMode === 'dark' ? '#121212' : '#F5F5F5',
        paper: themeMode === 'dark' ? '#1E1E1E' : '#FFFFFF',
      },
      text: {
        primary: themeMode === 'dark' ? '#E0E0E0' : '#000000',
        secondary: themeMode === 'dark' ? '#B0B0B0' : '#333333',
      },
      divider: themeMode === 'dark' ? '#424242' : '#E5E7EB',
      action: {
        hover: themeMode === 'dark' ? '#333333' : '#FFF0F3',
      },
      error: {
        main: themeMode === 'dark' ? '#EF5350' : '#f22c50',
      },
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: {
            textTransform: 'none',
          },
        },
      },
      MuiCssBaseline: {
        styleOverrides: `
          .pagination {
            display: flex;
            justify-content: center;
            list-style: none;
            padding: 0;
            margin-top: 16px;
          }
          .page-item {
            margin: 0 4px;
          }
          .page-link {
            padding: 6px 12px;
            border-radius: 4px;
            text-decoration: none;
            color: ${themeMode === 'dark' ? '#60A5FA' : '#f22c50'};
            background-color: ${themeMode === 'dark' ? '#1E1E1E' : '#FFFFFF'};
            border: 1px solid ${themeMode === 'dark' ? '#424242' : '#E5E7EB'};
            cursor: pointer;
          }
          .page-link:hover {
            background-color: ${themeMode === 'dark' ? '#333333' : '#FFF0F3'};
          }
          .active .page-link {
            background-color: ${themeMode === 'dark' ? '#60A5FA' : '#f22c50'};
            color: #FFFFFF;
            border-color: ${themeMode === 'dark' ? '#60A5FA' : '#f22c50'};
          }
          .indication-list, .contraindication-list {
            margin: 8px 0;
            padding-left: 20px;
          }
          .cnam-chip {
            margin: 4px;
          }
        `,
      },
    },
  });

  const toggleTheme = () => {
    const newTheme = themeMode === 'light' ? 'dark' : 'light';
    setThemeMode(newTheme);
    localStorage.setItem('themeMode', newTheme);
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ThemeContext.Provider value={{ themeMode, toggleTheme }}>
        <Router>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={<MainApp />} />
          </Routes>
        </Router>
      </ThemeContext.Provider>
    </ThemeProvider>
  );
}

export default App;