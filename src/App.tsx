/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Settings } from 'lucide-react';
import { PRODUCT_DOSES } from './constants';

export default function App() {
  const [data, setData] = useState<any[]>([]);
  const [selectedCities, setSelectedCities] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [showIntro, setShowIntro] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [selectedProductMaterials, setSelectedProductMaterials] = useState<string[]>([]);
  const [groups, setGroups] = useState<{name: string, items: string[]}[]>(() => {
    const saved = localStorage.getItem('groups');
    return saved ? JSON.parse(saved) : [];
  });
  const [groupName, setGroupName] = useState('');
  const [displayedGroup, setDisplayedGroup] = useState<{name: string, items: string[]} | null>(() => {
    const saved = localStorage.getItem('displayedGroup');
    return saved ? JSON.parse(saved) : null;
  });

  const toggleProductSelection = (materialCode: any) => {
    const code = materialCode?.toString();
    if (!code) return;
    setSelectedProductMaterials(prev => 
      prev.includes(code) ? prev.filter(m => m !== code) : [...prev, code]
    );
  };

  const selectAllFiltered = () => {
    const filteredCodes = filteredData.map(item => item["Material"]?.toString()).filter(Boolean);
    setSelectedProductMaterials(prev => Array.from(new Set([...prev, ...filteredCodes])));
  };

  const clearSelection = () => {
    setSelectedProductMaterials([]);
  };

  const deleteGroup = (e: React.MouseEvent, groupName: string) => {
    e.stopPropagation();
    const newGroups = groups.filter(g => g.name !== groupName);
    setGroups(newGroups);
    localStorage.setItem('groups', JSON.stringify(newGroups));
    if (displayedGroup?.name === groupName) {
      closeGroup();
    }
  };

  const createGroup = () => {
    if (groupName && selectedProductMaterials.length > 0) {
      const newGroups = [...groups, { name: groupName, items: selectedProductMaterials }];
      setGroups(newGroups);
      localStorage.setItem('groups', JSON.stringify(newGroups));
      setGroupName('');
      setSelectedProductMaterials([]);
    }
  };

  const selectGroup = (group: {name: string, items: string[]}) => {
    setDisplayedGroup(group);
    localStorage.setItem('displayedGroup', JSON.stringify(group));
  };

  const closeGroup = () => {
    setDisplayedGroup(null);
    localStorage.removeItem('displayedGroup');
  };

  const parseSafe = (val: any) => {
    if (typeof val === 'number') return val;
    if (typeof val === 'string') {
      return parseFloat(val.replace(',', '.'));
    }
    return 0;
  };

  useEffect(() => {
    // 3 second intro
    const timer = setTimeout(() => setShowIntro(false), 3000);
    
    // Data fetch
    const fetchData = async () => {
      const scriptUrl = "https://script.google.com/macros/s/AKfycbytWArH9xtxuLg9RJl6mZKvYS_72XK_49hYERps8JBwhURrc3GZvp7ccqk8UxIusH1rog/exec";
      try {
        let response = await fetch(`/api/data`);
        
        // Se retornar 404 ou erro, tenta buscar diretamente do Google (fallback para hosts estáticos)
        if (!response.ok || response.status === 404) {
          console.warn("Backend não encontrado (404). Tentando busca direta do Google...");
          response = await fetch(scriptUrl);
        }

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        
        const data = await response.json();
        console.log("Dados recebidos na App (completo):", data); 
          let materials = [];
          let doseMap = new Map();

          if (Array.isArray(data)) {
            materials = data;
          } else if (typeof data === 'object') {
            // Check for potential tabs/properties
            for (const key in data) {
              const lowerKey = key.toLowerCase();
              if (lowerKey === 'dose' || lowerKey === 'doses') {
                data[key].forEach((item: any) => {
                  // Case-insensitive lookup for Material and Dose columns
                  const mKey = Object.keys(item).find(k => k.toLowerCase() === 'material');
                  const dKey = Object.keys(item).find(k => k.toLowerCase() === 'dose');
                  if (mKey && dKey) {
                    doseMap.set(item[mKey]?.toString(), item[dKey]);
                  }
                });
              } else if (!materials.length && Array.isArray(data[key])) {
                // Assume the first array found is the materials list
                materials = data[key];
              }
            }
          }

        // Merge dose into materials
        const mergedMaterials = materials.map((item: any) => {
          const code = item["Material"]?.toString().trim();
          const doseFromSheet = doseMap.get(code);

          const calculatedDose = parseSafe(doseFromSheet) || PRODUCT_DOSES[code] || 0;
          
          if (code === "7000027320") {
            console.log(`DEBUG: Material ${code}, Dose Sheet: ${doseFromSheet}, Static: ${PRODUCT_DOSES[code]}, Final: ${calculatedDose}`);
          }

          return {
            ...item,
            CalculatedDose: calculatedDose
          };
        });
        
        setData(mergedMaterials);
      } catch (err) {
        console.error("Erro ao buscar dados:", err);
      }
    };

    fetchData();
      
    return () => clearTimeout(timer);
  }, []);

  const cities = ['Todos', ...Array.from(new Set(data.map(item => item["Centro"])))];

  const filteredData = data.filter(item => {
    // Se um grupo estiver sendo exibido, prioriza a exibição de todos os itens do grupo
    if (displayedGroup) {
      return displayedGroup.items.includes(item["Material"]?.toString());
    }

    const matchesCity = selectedCities.length === 0 || selectedCities.includes(item["Centro"]);
    const matchesSearch = item["Descrição"]?.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          item["Material"]?.toString().includes(searchTerm);
    return matchesCity && matchesSearch;
  });

  if (showIntro) {
    return (
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="min-h-screen bg-[#0a120a] flex flex-col items-center justify-center text-white"
      >
        <img src="https://ifudxfllenrtbhollajq.supabase.co/storage/v1/object/sign/SMART%20CALDA%20-%20OS%20E%20CALDA/logo%20cocal%20sem%20texto.png?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV80MzYxYzhmMC1mYjlhLTRlOGItOTFiYi0wZDVhNjdkMDE2YzEiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJTTUFSVCBDQUxEQSAtIE9TIEUgQ0FMREEvbG9nbyBjb2NhbCBzZW0gdGV4dG8ucG5nIiwiaWF0IjoxNzc4ODYwNTY0LCJleHAiOjE4MTAzOTY1NjR9.zeV5i5drsdY1RMz8q8WAgpDD-nBcybHpwBaZUgIdkiE" alt="Logo Cocal" className="w-32 h-32 object-contain mb-8" />
        <h1 className="text-3xl font-bold tracking-tight">Produção <span className="text-emerald-500 text-lg font-normal">| Insumo Agrícola</span></h1>
      </motion.div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a120a] text-white p-4 font-sans no-scrollbar">
      <header className="flex items-center justify-between border-b border-emerald-900/50 pb-4 mb-6">
        <div className="flex items-center gap-4">
          <img src="https://ifudxfllenrtbhollajq.supabase.co/storage/v1/object/sign/SMART%20CALDA%20-%20OS%20E%20CALDA/logo%20cocal%20sem%20texto.png?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV80MzYxYzhmMC1mYjlhLTRlOGItOTFiYi0wZDVhNjdkMDE2YzEiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJTTUFSVCBDQUxEQSAtIE9TIEUgQ0FMREEvbG9nbyBjb2NhbCBzZW0gdGV4dG8ucG5nIiwiaWF0IjoxNzc4ODYwNTY0LCJleHAiOjE4MTAzOTY1NjR9.zeV5i5drsdY1RMz8q8WAgpDD-nBcybHpwBaZUgIdkiE" alt="Logo Cocal" className="w-10 h-10 object-contain" />
          <h1 className="text-2xl font-bold tracking-tight">Produção <span className="text-gray-500 text-sm font-normal">| Insumo Agrícola</span></h1>
        </div>
      </header>


       <div className="mb-6 grid gap-4">
        <div>
          <label className="block text-sm text-gray-400 mb-2">Filtrar por Unidade:</label>
          <div className="flex flex-wrap gap-2">
            {cities.filter(c => c !== 'Todos').map(city => {
              const isSelected = selectedCities.includes(city);
              return (
                <button
                  key={city}
                  onClick={() => setSelectedCities(prev => 
                    isSelected ? prev.filter(c => c !== city) : [...prev, city]
                  )}
                  className={`px-3 py-1 rounded-full text-sm transition-colors border ${
                    isSelected ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-gray-900 border-gray-700 text-gray-400'
                  }`}
                >
                  {city}
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <label className="block text-sm text-gray-400 mb-2">Pesquisar Produto:</label>
          <input 
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="bg-gray-900 text-white p-2 rounded-lg border border-gray-700 w-full"
            placeholder="Nome ou código do produto..."
          />
        </div>
        <div className="border-t border-emerald-800 pt-6 mt-2">
          <div className="flex justify-between items-center mb-2">
            <label className="block text-sm text-gray-400">Novo Grupo:</label>
            <div className="flex gap-2">
              <button onClick={selectAllFiltered} className="text-xs text-emerald-500 hover:text-emerald-400 font-medium">Selecionar Todos Filtrados</button>
              <button onClick={clearSelection} className="text-xs text-red-500 hover:text-red-400 font-medium">Limpar Seleção</button>
            </div>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              className="bg-gray-900 text-white p-2 rounded-lg border border-gray-700 flex-grow"
              placeholder="Nome do grupo..."
            />
            <button
               onClick={createGroup}
               disabled={selectedProductMaterials.length === 0 || !groupName}
               className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-2 px-4 rounded-lg"
            >
               Criar
            </button>
          </div>
        </div>

        {groups.length > 0 && (
          <div className="mt-2">
            <h3 className="text-sm font-bold text-gray-400 mb-2">Grupos Criados:</h3>
            <div className="flex flex-wrap gap-2">
              {groups.map((g, i) => (
                <button
                  key={i}
                  onClick={() => selectGroup(g)}
                  className={`p-2 rounded-lg border text-sm text-left hover:border-emerald-500 flex items-center gap-2 group ${
                    displayedGroup?.name === g.name ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-emerald-950 border-emerald-900 text-gray-300'
                  }`}
                >
                  <span className="font-bold">{g.name}</span> 
                  <span className={displayedGroup?.name === g.name ? 'text-emerald-200' : 'text-gray-500'}>({g.items.length})</span>
                  <div 
                    onClick={(e) => deleteGroup(e, g.name)}
                    className="ml-1 text-red-400 hover:text-red-300 p-1 rounded hover:bg-red-900/50"
                  >
                    ×
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

        {displayedGroup && (
          <div className="bg-emerald-900/20 border border-emerald-500/50 p-4 rounded-lg mb-6 flex justify-between items-center">
            <h2 className="text-xl font-bold text-white">Visualizando Grupo: {displayedGroup.name}</h2>
            <button onClick={closeGroup} className="text-gray-400 hover:text-white bg-emerald-950 px-3 py-1 rounded">Fechar Grupo</button>
          </div>
        )}

      <main className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filteredData.map((item, index) => {
          // Tentar obter a dose, se não existir, assume-se que não é possível calcular
          const dose = item["CalculatedDose"] || 0;
          const estoque = parseSafe(item["Estoque Almox."]);
          const areaAtendida = dose > 0 ? (estoque / dose) : 0;
          return (
            <div key={index} onClick={() => setSelectedProduct(item)} className={`bg-gray-900 p-6 rounded-2xl border ${selectedProductMaterials.includes(item["Material"]?.toString()) ? 'border-emerald-400' : 'border-emerald-500/30'} cursor-pointer hover:border-emerald-400 transition-colors`}>
              <div className="flex justify-between items-start mb-1">
                <h2 className="text-lg font-semibold text-white">{item["Descrição"]}</h2>
                <input 
                  type="checkbox"
                  checked={selectedProductMaterials.includes(item["Material"]?.toString())}
                  onClick={(e) => e.stopPropagation()}
                  onChange={() => toggleProductSelection(item["Material"])}
                  className="w-5 h-5 accent-emerald-500 cursor-pointer"
                />
              </div>
              <p className="text-sm text-emerald-400 mb-2 font-medium">{item["Centro"]}</p>
              <p className="text-xs text-gray-400 mb-4">Material: {item["Material"]}</p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                 <div className="bg-emerald-950 p-2 rounded-lg border border-emerald-900/50">Estoque Almox.: <span className="font-bold text-emerald-400">{item["Estoque Almox."]}</span></div>
                 <div className="bg-emerald-950 p-2 rounded-lg border border-emerald-900/50">Área Atendida (ha): <span className="font-bold text-white">{dose > 0 ? areaAtendida.toFixed(2) : "N/A"}</span></div>
              </div>
            </div>
          )
        })}
      </main>

      {selectedProduct && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 overflow-y-auto" onClick={() => setSelectedProduct(null)}>
          <div className="bg-gray-900 p-6 rounded-2xl border border-emerald-500 w-full max-w-4xl my-8" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-6">
              <div>
                <h2 className="text-2xl font-bold text-white">{selectedProduct["Descrição"]}</h2>
                <p className="text-emerald-500">Material: {selectedProduct["Material"]}</p>
              </div>
              <button 
                onClick={() => setSelectedProduct(null)}
                className="text-gray-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="space-y-6">
              {data.filter(item => item["Material"]?.toString() === selectedProduct["Material"]?.toString()).map((version, idx) => (
                <div key={idx} className="bg-emerald-950/30 p-4 rounded-xl border border-emerald-900/50">
                  <h3 className="text-lg font-bold text-emerald-400 mb-3 border-b border-emerald-900/30 pb-1">{version["Centro"]}</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    {Object.entries(version).map(([key, value]) => (
                      <div key={key} className="bg-gray-900/50 p-2 rounded border border-gray-800">
                        <span className="block text-xs text-gray-500 uppercase tracking-wider">{key}</span>
                        <span className="block font-medium text-white break-all">{String(value)}</span>
                      </div>
                    ))}
                    <div className="bg-emerald-900/50 p-2 rounded border border-emerald-800">
                      <span className="block text-xs text-emerald-300 uppercase tracking-wider">Área Atendida (ha)</span>
                      <span className="block font-bold text-white">
                        {version["CalculatedDose"] > 0 
                          ? (parseSafe(version["Estoque Almox."]) / version["CalculatedDose"]).toFixed(2) 
                          : "N/A"}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button 
              onClick={() => setSelectedProduct(null)}
              className="mt-8 w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-4 rounded-xl transition-colors"
            >
              Fechar Detalhes
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
