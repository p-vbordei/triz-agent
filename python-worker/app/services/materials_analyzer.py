"""
Materials Analyzer Service
Analyzes material properties and applications
"""

import re
import logging
from typing import Dict, Any, List, Optional

logger = logging.getLogger(__name__)

class MaterialsAnalyzer:
    """Analyze materials for properties and applications"""
    
    def __init__(self):
        """Initialize materials analyzer"""
        self.property_patterns = self._initialize_property_patterns()
        self.material_categories = self._initialize_material_categories()
    
    def _initialize_property_patterns(self) -> Dict[str, str]:
        """Initialize regex patterns for property extraction"""
        return {
            "density": r"density[:\s]+(\d+(?:\.\d+)?)\s*([kg/m³|g/cm³|g/cc|kg/m3|g/cm3]+)?",
            "strength": r"(?:tensile\s+)?strength[:\s]+(\d+(?:\.\d+)?)\s*([MPa|GPa|psi|ksi]+)?",
            "melting_point": r"melting\s+(?:point|temperature)[:\s]+(\d+(?:\.\d+)?)\s*([°C|°F|K|C|F]+)?",
            "elastic_modulus": r"(?:elastic\s+)?modulus[:\s]+(\d+(?:\.\d+)?)\s*([GPa|MPa|psi]+)?",
            "thermal_conductivity": r"thermal\s+conductivity[:\s]+(\d+(?:\.\d+)?)\s*([W/mK|W/m-K]+)?",
            "electrical_conductivity": r"electrical\s+conductivity[:\s]+(\d+(?:\.\d+)?)\s*([S/m|MS/m]+)?",
            "hardness": r"hardness[:\s]+(\d+(?:\.\d+)?)\s*([HRC|HRB|HV|HB]+)?",
            "temperature_range": r"temperature\s+range[:\s]+(-?\d+)\s*to\s*(-?\d+)\s*([°C|°F|K]+)?",
            "coefficient_thermal_expansion": r"(?:CTE|thermal\s+expansion)[:\s]+(\d+(?:\.\d+)?)\s*([×10⁻⁶/K|ppm/K]+)?"
        }
    
    def _initialize_material_categories(self) -> Dict[str, List[str]]:
        """Initialize material category keywords"""
        return {
            "metals": ["steel", "aluminum", "titanium", "copper", "iron", "nickel", "zinc", "alloy"],
            "ceramics": ["ceramic", "porcelain", "alumina", "zirconia", "silicon carbide", "silicon nitride"],
            "polymers": ["polymer", "plastic", "resin", "rubber", "elastomer", "thermoplastic", "thermoset"],
            "composites": ["composite", "fiber-reinforced", "carbon fiber", "fiberglass", "laminate"],
            "smart_materials": ["shape memory", "piezoelectric", "magnetostrictive", "electroactive", "self-healing"],
            "nanomaterials": ["nano", "graphene", "carbon nanotube", "quantum dot", "nanoparticle"],
            "biomaterials": ["biocompatible", "biodegradable", "biopolymer", "tissue", "implant"]
        }
    
    async def analyze(
        self,
        material_description: str,
        extract_properties: bool = True,
        find_applications: bool = True
    ) -> Dict[str, Any]:
        """
        Analyze material description
        
        Args:
            material_description: Material description text
            extract_properties: Whether to extract properties
            find_applications: Whether to find applications
            
        Returns:
            Analysis results
        """
        analysis = {}
        
        # Identify material type
        analysis["material_type"] = self._identify_material_type(material_description)
        
        # Extract material name
        analysis["material_name"] = self._extract_material_name(material_description)
        
        # Categorize material
        analysis["category"] = self._categorize_material(material_description)
        
        # Extract properties if requested
        if extract_properties:
            analysis["properties"] = self._extract_properties(material_description)
            analysis["performance_metrics"] = self._calculate_performance_metrics(analysis["properties"])
        
        # Find applications if requested
        if find_applications:
            analysis["applications"] = self._extract_applications(material_description)
            analysis["industry_sectors"] = self._identify_industry_sectors(material_description)
        
        # Extract advantages and limitations
        analysis["advantages"] = self._extract_advantages(material_description)
        analysis["limitations"] = self._extract_limitations(material_description)
        
        # Processing methods
        analysis["processing_methods"] = self._extract_processing_methods(material_description)
        
        # Environmental impact
        analysis["environmental_impact"] = self._assess_environmental_impact(material_description)
        
        # Innovation potential
        analysis["innovation_potential"] = self._assess_innovation_potential(material_description)
        
        return analysis
    
    def _identify_material_type(self, text: str) -> str:
        """
        Identify the type of material
        
        Args:
            text: Material description
            
        Returns:
            Material type
        """
        text_lower = text.lower()
        
        # Check for specific material type indicators
        if "composite" in text_lower or "fiber-reinforced" in text_lower:
            return "composite"
        elif "alloy" in text_lower:
            return "alloy"
        elif "polymer" in text_lower or "plastic" in text_lower:
            return "polymer"
        elif "ceramic" in text_lower:
            return "ceramic"
        elif "nano" in text_lower:
            return "nanomaterial"
        elif any(metal in text_lower for metal in ["steel", "aluminum", "titanium", "copper"]):
            return "metal"
        else:
            return "unknown"
    
    def _extract_material_name(self, text: str) -> str:
        """
        Extract material name from description
        
        Args:
            text: Material description
            
        Returns:
            Material name
        """
        # Look for common material name patterns
        patterns = [
            r"(?:material|substance|compound)\s+(?:is|called|named)\s+([A-Z][\w\s-]+)",
            r"([A-Z][\w-]+(?:\s+[A-Z][\w-]+)*)\s+(?:is|was|has been)",
            r"(?:new|novel|innovative)\s+([A-Z][\w\s-]+)\s+(?:material|composite|alloy)"
        ]
        
        for pattern in patterns:
            match = re.search(pattern, text)
            if match:
                return match.group(1).strip()
        
        # Fallback: First capitalized phrase
        match = re.search(r"([A-Z][\w-]+(?:\s+[A-Z][\w-]+)*)", text)
        if match:
            return match.group(1)
        
        return "Unnamed material"
    
    def _categorize_material(self, text: str) -> List[str]:
        """
        Categorize material based on keywords
        
        Args:
            text: Material description
            
        Returns:
            List of categories
        """
        categories = []
        text_lower = text.lower()
        
        for category, keywords in self.material_categories.items():
            for keyword in keywords:
                if keyword in text_lower:
                    categories.append(category)
                    break
        
        return categories if categories else ["uncategorized"]
    
    def _extract_properties(self, text: str) -> Dict[str, Any]:
        """
        Extract material properties from text
        
        Args:
            text: Material description
            
        Returns:
            Extracted properties
        """
        properties = {}
        
        for prop_name, pattern in self.property_patterns.items():
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                value = match.group(1)
                unit = match.group(2) if match.lastindex >= 2 else ""
                
                properties[prop_name] = {
                    "value": float(value) if '.' in value else int(value),
                    "unit": unit.strip() if unit else "unknown"
                }
        
        # Extract additional numerical properties
        generic_pattern = r"(\w+)[:\s]+(\d+(?:\.\d+)?)\s*([a-zA-Z/%°]+)?"
        matches = re.finditer(generic_pattern, text)
        
        for match in matches:
            prop = match.group(1).lower()
            if prop not in properties and any(term in prop for term in ["coefficient", "ratio", "factor", "index"]):
                properties[prop] = {
                    "value": float(match.group(2)),
                    "unit": match.group(3) if match.group(3) else ""
                }
        
        return properties
    
    def _calculate_performance_metrics(self, properties: Dict[str, Any]) -> Dict[str, float]:
        """
        Calculate performance metrics from properties
        
        Args:
            properties: Extracted properties
            
        Returns:
            Performance metrics
        """
        metrics = {}
        
        # Specific strength (strength/density)
        if "strength" in properties and "density" in properties:
            strength = properties["strength"]["value"]
            density = properties["density"]["value"]
            if density > 0:
                metrics["specific_strength"] = strength / density
        
        # Stiffness-to-weight ratio
        if "elastic_modulus" in properties and "density" in properties:
            modulus = properties["elastic_modulus"]["value"]
            density = properties["density"]["value"]
            if density > 0:
                metrics["stiffness_to_weight"] = modulus / density
        
        # Temperature resistance score
        if "melting_point" in properties:
            melting = properties["melting_point"]["value"]
            # Normalize to 0-100 scale (assuming max 4000°C)
            metrics["temperature_resistance"] = min(100, (melting / 4000) * 100)
        
        return metrics
    
    def _extract_applications(self, text: str) -> List[str]:
        """
        Extract material applications
        
        Args:
            text: Material description
            
        Returns:
            List of applications
        """
        applications = []
        
        # Application indicator patterns
        patterns = [
            r"(?:used|applied|utilized)\s+(?:in|for)\s+([^.,;]+)",
            r"applications?\s+(?:include|are|such as)\s+([^.,;]+)",
            r"suitable\s+for\s+([^.,;]+)",
            r"ideal\s+for\s+([^.,;]+)"
        ]
        
        for pattern in patterns:
            matches = re.finditer(pattern, text, re.IGNORECASE)
            for match in matches:
                application = match.group(1).strip()
                if len(application) < 100:  # Reasonable length
                    applications.append(application)
        
        return list(set(applications))[:10]  # Remove duplicates, limit to 10
    
    def _identify_industry_sectors(self, text: str) -> List[str]:
        """
        Identify relevant industry sectors
        
        Args:
            text: Material description
            
        Returns:
            List of industry sectors
        """
        sectors = []
        text_lower = text.lower()
        
        industry_keywords = {
            "aerospace": ["aerospace", "aircraft", "aviation", "spacecraft"],
            "automotive": ["automotive", "vehicle", "car", "automobile"],
            "medical": ["medical", "biomedical", "healthcare", "implant", "surgical"],
            "electronics": ["electronic", "semiconductor", "circuit", "chip"],
            "construction": ["construction", "building", "infrastructure", "civil"],
            "energy": ["energy", "battery", "solar", "fuel cell", "power"],
            "marine": ["marine", "naval", "ship", "underwater", "offshore"],
            "sports": ["sports", "athletic", "recreational", "fitness"]
        }
        
        for sector, keywords in industry_keywords.items():
            for keyword in keywords:
                if keyword in text_lower:
                    sectors.append(sector)
                    break
        
        return list(set(sectors))
    
    def _extract_advantages(self, text: str) -> List[str]:
        """
        Extract material advantages
        
        Args:
            text: Material description
            
        Returns:
            List of advantages
        """
        advantages = []
        
        advantage_patterns = [
            r"advantage[s]?\s+(?:include|are|:)\s+([^.,;]+)",
            r"benefit[s]?\s+(?:include|are|:)\s+([^.,;]+)",
            r"(?:high|excellent|superior|outstanding)\s+(\w+)",
            r"(?:improved|enhanced|better)\s+(\w+)"
        ]
        
        for pattern in advantage_patterns:
            matches = re.finditer(pattern, text, re.IGNORECASE)
            for match in matches:
                advantages.append(match.group(1).strip())
        
        return advantages[:5]
    
    def _extract_limitations(self, text: str) -> List[str]:
        """
        Extract material limitations
        
        Args:
            text: Material description
            
        Returns:
            List of limitations
        """
        limitations = []
        
        limitation_patterns = [
            r"limitation[s]?\s+(?:include|are|:)\s+([^.,;]+)",
            r"drawback[s]?\s+(?:include|are|:)\s+([^.,;]+)",
            r"(?:poor|low|limited|weak)\s+(\w+)",
            r"(?:sensitive|susceptible)\s+to\s+([^.,;]+)"
        ]
        
        for pattern in limitation_patterns:
            matches = re.finditer(pattern, text, re.IGNORECASE)
            for match in matches:
                limitations.append(match.group(1).strip())
        
        return limitations[:5]
    
    def _extract_processing_methods(self, text: str) -> List[str]:
        """
        Extract processing methods
        
        Args:
            text: Material description
            
        Returns:
            List of processing methods
        """
        methods = []
        text_lower = text.lower()
        
        processing_keywords = [
            "casting", "forging", "machining", "welding", "3d printing",
            "additive manufacturing", "injection molding", "extrusion",
            "sintering", "heat treatment", "coating", "plating",
            "chemical vapor deposition", "physical vapor deposition"
        ]
        
        for keyword in processing_keywords:
            if keyword in text_lower:
                methods.append(keyword)
        
        return methods
    
    def _assess_environmental_impact(self, text: str) -> Dict[str, Any]:
        """
        Assess environmental impact
        
        Args:
            text: Material description
            
        Returns:
            Environmental impact assessment
        """
        impact = {
            "recyclable": False,
            "biodegradable": False,
            "sustainable": False,
            "eco_friendly": False,
            "score": 0
        }
        
        text_lower = text.lower()
        
        if "recycl" in text_lower:
            impact["recyclable"] = True
            impact["score"] += 25
        
        if "biodegrad" in text_lower:
            impact["biodegradable"] = True
            impact["score"] += 25
        
        if "sustainable" in text_lower or "renewable" in text_lower:
            impact["sustainable"] = True
            impact["score"] += 25
        
        if "eco" in text_lower or "green" in text_lower or "environmental" in text_lower:
            impact["eco_friendly"] = True
            impact["score"] += 25
        
        return impact
    
    def _assess_innovation_potential(self, text: str) -> Dict[str, Any]:
        """
        Assess innovation potential of material
        
        Args:
            text: Material description
            
        Returns:
            Innovation potential assessment
        """
        potential = {
            "novelty": 0,
            "versatility": 0,
            "performance": 0,
            "overall_score": 0
        }
        
        text_lower = text.lower()
        
        # Novelty indicators
        novelty_keywords = ["novel", "new", "innovative", "breakthrough", "revolutionary", "unique"]
        potential["novelty"] = sum(10 for keyword in novelty_keywords if keyword in text_lower)
        
        # Versatility indicators
        versatility_keywords = ["versatile", "multi-functional", "adaptable", "flexible", "tunable"]
        potential["versatility"] = sum(10 for keyword in versatility_keywords if keyword in text_lower)
        
        # Performance indicators
        performance_keywords = ["high-performance", "superior", "excellent", "outstanding", "exceptional"]
        potential["performance"] = sum(10 for keyword in performance_keywords if keyword in text_lower)
        
        # Calculate overall score
        potential["overall_score"] = min(100, potential["novelty"] + potential["versatility"] + potential["performance"])
        
        return potential