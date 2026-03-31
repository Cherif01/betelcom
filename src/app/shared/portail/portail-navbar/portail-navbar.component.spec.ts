import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PortailNavbarComponent } from './portail-navbar.component';

describe('PortailNavbarComponent', () => {
  let component: PortailNavbarComponent;
  let fixture: ComponentFixture<PortailNavbarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PortailNavbarComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PortailNavbarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
