// Tampa da caixa de botão arcade (versão paramétrica baseada em button_box_lid.stl)

/* [Dimensões da Tampa] */
// Largura externa da tampa (mm)
box_width = 80;
// Profundidade externa da tampa (mm)
box_depth = 80;
// Espessura total da tampa (mm)
lid_thickness = 6;
// Raio externo dos cantos (mm)
outer_corner_radius = 10;
// Raio do arredondamento da borda superior (mm)
top_fillet_radius = 2.5;

/* [Furo do Botão Arcade] */
// Diâmetro do furo passante para o botão (rosca Ø 27,5 mm + 0,5 mm de folga FDM; STL original era 30,4 mm) (mm)
button_hole_diameter = 28.0;
// Diâmetro do rebaixo circular inferior (mm)
button_recess_diameter = 50;
// Profundidade do rebaixo inferior (deixa 3 mm de espessura na placa superior) (mm)
button_recess_depth = 3;

/* [Furos dos Parafusos] */
// Distância do centro até cada furo no eixo X e Y (mm)
screw_hole_offset = 30;
// Diâmetro do furo passante do parafuso (mm)
screw_through_diameter = 3.2;
// Diâmetro do rebaixo para a cabeça do parafuso (mm)
screw_counterbore_diameter = 6;
// Altura Z da base do rebaixo da cabeça do parafuso (mm)
screw_counterbore_floor_z = 2.8;

/* [LED 5 mm] */
// Habilitar furo para LED indicador de 5 mm
led_enabled = true;
// Posição X do centro do LED (0 = centralizado) (mm)
led_x = 0;
// Posição Y do centro do LED (+29 mm = atrás/topo, alinhado com botão e P10) (mm)
led_y = 29;
// Diâmetro do furo passante do LED de 5 mm (+0,2 mm folga FDM) (mm)
led_hole_diameter = 5.2;
// Diâmetro do rebaixo inferior para a aba do LED (~5,9 mm) (mm)
led_recess_diameter = 6.5;
// Profundidade do rebaixo inferior (deixa 3 mm superiores para cúpula sobressair ~5,6 mm) (mm)
led_recess_depth = 3.0;
// Raio suavizado na saída superior para refletir a luz ao redor (0 = borda reta) (mm)
led_top_fillet_radius = 1.8;

/* [Qualidade da Malha] */
$fn = 64;

function lid_total_height() = lid_thickness;
function lid_button_hole_diameter() = button_hole_diameter;
function lid_button_recess_depth() = button_recess_depth;
function lid_led_enabled() = led_enabled;
function lid_led_x() = led_x;
function lid_led_y() = led_y;
function lid_led_recess_depth() = led_recess_depth;

module lid_corner_profile() {
    r = outer_corner_radius;
    f = top_fillet_radius;
    h = lid_thickness;

    union() {
        square([r, h - f]);
        square([r - f, h]);
        translate([r - f, h - f])
            circle(r = f);
    }
}

module lid_outer_shell() {
    dx = box_width / 2 - outer_corner_radius;
    dy = box_depth / 2 - outer_corner_radius;

    hull() {
        for (sx = [-1, 1], sy = [-1, 1]) {
            translate([sx * dx, sy * dy, 0])
                rotate_extrude(angle = 360)
                    lid_corner_profile();
        }
    }
}

module led_cutout() {
    r_h = led_hole_diameter / 2;
    f = min(led_top_fillet_radius, lid_thickness - led_recess_depth - 0.4);

    translate([led_x, led_y, 0]) {
        // Furo passante para o corpo de 5 mm
        translate([0, 0, -1])
            cylinder(h = lid_thickness + 2, d = led_hole_diameter);

        // Rebaixo inferior para encaixe da aba do LED
        if (led_recess_depth > 0) {
            translate([0, 0, -1])
                cylinder(h = led_recess_depth + 1, d = led_recess_diameter);
        }

        // Raio suavizado na saída superior para refletir a luz ao redor
        if (led_top_fillet_radius > 0) {
            rotate_extrude(angle = 360)
                difference() {
                    translate([0, lid_thickness - f])
                        square([r_h + f, f + 1]);
                    translate([r_h + f, lid_thickness - f])
                        circle(r = f);
                }
        }
    }
}

module button_box_lid() {
    difference() {
        lid_outer_shell();

        // Furo central do botão
        translate([0, 0, -1])
            cylinder(h = lid_thickness + 2, d = button_hole_diameter);

        // Rebaixo inferior para porca/corpo do botão
        translate([0, 0, -1])
            cylinder(h = button_recess_depth + 1, d = button_recess_diameter);

        // 4 furos passantes com rebaixo para cabeça dos parafusos
        for (sx = [-1, 1], sy = [-1, 1]) {
            translate([sx * screw_hole_offset, sy * screw_hole_offset, -1])
                cylinder(h = lid_thickness + 2, d = screw_through_diameter);

            translate([sx * screw_hole_offset, sy * screw_hole_offset, screw_counterbore_floor_z])
                cylinder(h = lid_thickness - screw_counterbore_floor_z + 1, d = screw_counterbore_diameter);
        }

        // Furo do LED de 5 mm com rebaixo inferior e raio refletor superior
        if (led_enabled) {
            led_cutout();
        }
    }
}

button_box_lid();

